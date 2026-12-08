import os
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request

from backend import config
from backend.agents.query_parser import parse_query
from backend.api.schemas import (
    PackingSaveRequest,
    ParseRequest,
    PlanRequest,
    ReplanRequest,
    SaveTripRequest,
    UserMemoryUpdateRequest,
)
from backend.auth.supabase_auth import get_current_user, get_optional_user, is_supabase_configured
from backend.storage.packing_db import get_packing_lists, list_user_packing_trips, save_packing_lists
from backend.storage.user_trips_db import (
    clear_trip_history,
    delete_history_item,
    delete_saved_trip,
    delete_user_memory,
    get_history_item,
    get_last_trip_search,
    get_saved_trip,
    get_user_memory,
    learn_from_trip,
    list_saved_trips,
    list_trip_history,
    record_trip_search,
    save_user_memory,
    save_user_trip,
    update_trip_plan_by_thread,
)
from backend.cache.rate_limiter import is_allowed
from backend.cache.redis_client import get_redis, get_redis_details, probe_redis
from backend.graph.builder import get_graph
from backend.graph.checkpointer import SQLITE_FILE
from backend.graph.replan import replan
from backend.guardrails.input_checks import InputRejected, check_input
from backend.guardrails.output_checks import check_output
from backend.models.trip_query import ParseResult
from backend.observability.logging import log_event, request_id_var
from backend.observability.metrics import record_event, record_plan, snapshot
from backend.observability.tracing import run_config

router = APIRouter()

RESPONSE_FIELDS = [
    "mode", "trip", "needs_clarification", "question", "transport", "recommended_transport",
    "selected_transport", "hotels", "chosen_hotel", "weather", "activities", "budget",
    "itinerary", "errors", "memory_applied",
]


def rate_limit(request: Request):
    user_key = request.client.host if request.client else "unknown"
    if not is_allowed(user_key):
        record_event("rate_limit", f"Rate limit exceeded for {user_key}", level="warn")
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a minute.")


def safe_query(query: str) -> str:
    try:
        return check_input(query)
    except InputRejected as e:
        log_event("input blocked", reason=str(e))
        record_event("guardrail", f"Blocked query: {str(e)[:80]}", level="warn")
        raise HTTPException(status_code=400, detail=str(e))


def to_response(thread_id: str, state: dict) -> dict:
    response = {field: state.get(field) for field in RESPONSE_FIELDS}
    response["thread_id"] = thread_id
    response["warnings"] = check_output(state)
    return response


def _llm_pipeline_config() -> list[dict]:
    """Real ordered multi-provider LLM failover chain derived from active environment config."""
    tiers = [
        {
            "tier": 1,
            "provider": "OpenRouter",
            "model": config.OPENROUTER_MODEL,
            "configured": bool(config.OPENROUTER_API_KEY),
            "role": "Primary" if config.OPENROUTER_API_KEY else "Unconfigured",
        },
        {
            "tier": 2,
            "provider": "Google Gemini",
            "model": config.GEMINI_MODEL,
            "configured": bool(config.GEMINI_API_KEY),
            "role": (
                "Primary"
                if (not config.OPENROUTER_API_KEY and config.GEMINI_API_KEY)
                else ("Fallback" if config.GEMINI_API_KEY else "Unconfigured")
            ),
        },
        {
            "tier": 3,
            "provider": "Groq",
            "model": config.GROQ_MODEL,
            "configured": bool(config.GROQ_API_KEY),
            "role": (
                "Primary"
                if (not config.OPENROUTER_API_KEY and not config.GEMINI_API_KEY and config.GROQ_API_KEY)
                else ("Fallback" if config.GROQ_API_KEY else "Unconfigured")
            ),
        },
        {
            "tier": 4,
            "provider": "Local Ollama",
            "model": config.OLLAMA_MODEL,
            "configured": True,
            "role": "Local Safety Net",
        },
    ]
    return tiers


@router.get("/health")
async def health():
    graph = await get_graph()
    storage = type(graph.checkpointer).__name__.replace("Async", "").replace("Saver", "")
    redis_details = get_redis_details()
    sqlite_kb = (
        round(Path(SQLITE_FILE).stat().st_size / 1024, 1)
        if Path(SQLITE_FILE).exists()
        else None
    )
    return {
        "status": "ok",
        "redis": redis_details["connected"],
        "redis_ping_ms": redis_details["ping_ms"],
        "plan_storage": storage,
        "sqlite_size_kb": sqlite_kb,
        "model": config.ACTIVE_MODEL,
        "auth_configured": is_supabase_configured(),
        "langsmith_tracing": os.getenv("LANGSMITH_TRACING", "false").lower() == "true",
        "langsmith_project": os.getenv("LANGSMITH_PROJECT", "otter"),
        "rate_limit_per_minute": config.RATE_LIMIT_PER_MINUTE,
    }


@router.get("/auth/me")
async def auth_me(user: dict = Depends(get_current_user)):
    """Return the authenticated Supabase user's verified profile."""
    return {"user": user}


@router.get("/stats")
async def stats():
    """Real-time telemetry numbers for the System Monitoring dashboard."""
    data = snapshot()
    client = get_redis()
    hits = int(client.get("stats:cache:hit") or 0) if client else 0
    misses = int(client.get("stats:cache:miss") or 0) if client else 0
    redis_details = get_redis_details()

    graph = await get_graph()
    storage = type(graph.checkpointer).__name__.replace("Async", "").replace("Saver", "")
    sqlite_kb = (
        round(Path(SQLITE_FILE).stat().st_size / 1024, 1)
        if Path(SQLITE_FILE).exists()
        else None
    )

    data["cache"] = {
        "hits": hits,
        "misses": misses,
        "hit_ratio": round(hits / (hits + misses), 3) if (hits + misses) > 0 else None,
    }
    data["redis"] = redis_details
    data["model"] = config.ACTIVE_MODEL
    data["llm_pipeline"] = _llm_pipeline_config()
    data["services"] = {
        "plan_storage": storage,
        "sqlite_size_kb": sqlite_kb,
        "auth_configured": is_supabase_configured(),
        "langsmith_tracing": os.getenv("LANGSMITH_TRACING", "false").lower() == "true",
        "langsmith_project": os.getenv("LANGSMITH_PROJECT", "otter"),
        "rate_limit_per_minute": config.RATE_LIMIT_PER_MINUTE,
        "prometheus_endpoint": "/metrics",
    }
    return data


@router.post("/stats/redis/probe")
def stats_redis_probe():
    """Trigger a real live SET -> GET -> DEL probe on Redis and return round-trip latency."""
    result = probe_redis()
    if result.get("ok"):
        record_event(
            "redis_probe",
            f"Live Redis probe passed (ping {result['ping_ms']}ms, R/W {result['roundtrip_ms']}ms)",
            level="success",
        )
    else:
        record_event("redis_probe", f"Redis probe failed: {result.get('error', 'unreachable')}", level="error")
    return result


@router.post("/parse", response_model=ParseResult, dependencies=[Depends(rate_limit)])
def parse(request: ParseRequest):
    query = safe_query(request.query)
    try:
        return parse_query(query, request.mode)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")


@router.post("/plan", dependencies=[Depends(rate_limit)])
async def plan(request: PlanRequest, user: Optional[dict] = Depends(get_optional_user)):
    query = safe_query(request.query)
    graph = await get_graph()
    thread_id = str(uuid.uuid4())
    run = run_config(thread_id, request.mode, request_id_var.get())
    user_memory = get_user_memory(user["id"]) if user else None
    try:
        state = await graph.ainvoke(
            {
                "mode": request.mode,
                "query": query,
                "retries": 0,
                "errors": [],
                "user_memory": user_memory,
            },
            run,
        )
    except Exception as e:
        record_plan(request.mode, "error")
        log_event("plan failed", mode=request.mode, error=str(e)[:200])
        raise HTTPException(status_code=502, detail=f"Planning failed: {e}")

    outcome = "clarification" if state.get("needs_clarification") else "ok"
    record_plan(request.mode, outcome)
    log_event(
        "plan done",
        mode=request.mode,
        outcome=outcome,
        thread_id=thread_id,
        user_id=(user or {}).get("id"),
    )
    response = to_response(thread_id, state)

    if user:
        try:
            record_trip_search(user["id"], thread_id, query, request.mode, outcome, response)
            if outcome == "ok":
                learn_from_trip(user["id"], state.get("trip"))
        except Exception as e:
            log_event("user memory save error", error=str(e)[:120])

    return response


@router.post("/replan", dependencies=[Depends(rate_limit)])
async def replan_route(request: ReplanRequest, user: Optional[dict] = Depends(get_optional_user)):
    try:
        state = await replan(request.thread_id, request.selected_transport)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    record_plan(state["mode"], "replan")
    response = to_response(request.thread_id, state)
    if user:
        try:
            update_trip_plan_by_thread(user["id"], request.thread_id, response)
        except Exception as e:
            log_event("user replan sync error", error=str(e)[:120])
    return response


# ---------- Per-User Memory, Saved Trips & Last Trip Search ----------

@router.get("/user/memory")
async def user_memory_get(user: dict = Depends(get_current_user)):
    """Get the signed-in user's personalized travel memory."""
    return {"memory": get_user_memory(user["id"])}


@router.put("/user/memory")
async def user_memory_put(request: UserMemoryUpdateRequest, user: dict = Depends(get_current_user)):
    """Save/update the signed-in user's personalized travel memory."""
    updated = save_user_memory(user["id"], request.model_dump())
    return {"memory": updated}


@router.delete("/user/memory")
async def user_memory_delete(user: dict = Depends(get_current_user)):
    """Reset the signed-in user's travel memory."""
    cleared = delete_user_memory(user["id"])
    return {"memory": cleared}


@router.get("/user/trips/saved")
async def user_saved_trips_list(user: dict = Depends(get_current_user)):
    """List all trips bookmarked by the signed-in user."""
    return {"trips": list_saved_trips(user["id"])}


@router.post("/user/trips/saved")
async def user_saved_trips_create(request: SaveTripRequest, user: dict = Depends(get_current_user)):
    """Bookmark/save a trip plan for the signed-in user."""
    saved = save_user_trip(
        user["id"],
        thread_id=request.thread_id,
        query=request.query,
        mode=request.mode,
        plan=request.plan,
        title=request.title,
    )
    return {"trip": saved}


@router.get("/user/trips/saved/{trip_id}")
async def user_saved_trip_detail(trip_id: str, user: dict = Depends(get_current_user)):
    """Load a full saved trip plan for the signed-in user."""
    item = get_saved_trip(user["id"], trip_id)
    if not item:
        raise HTTPException(status_code=404, detail="Saved trip not found.")
    return {"trip": item}


@router.delete("/user/trips/saved/{trip_id}")
async def user_saved_trip_remove(trip_id: str, user: dict = Depends(get_current_user)):
    """Remove a saved trip for the signed-in user."""
    deleted = delete_saved_trip(user["id"], trip_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Saved trip not found.")
    return {"deleted": True}


@router.get("/user/trips/history")
async def user_trip_history_list(limit: int = 15, user: dict = Depends(get_current_user)):
    """List the signed-in user's recent trip searches plus their last completed trip."""
    return {
        "last_trip": get_last_trip_search(user["id"]),
        "history": list_trip_history(user["id"], limit=max(1, min(limit, 50))),
    }


@router.get("/user/trips/history/{history_id}")
async def user_trip_history_detail(history_id: str, user: dict = Depends(get_current_user)):
    """Load a full historical trip search by ID."""
    item = get_history_item(user["id"], history_id)
    if not item:
        raise HTTPException(status_code=404, detail="Trip history entry not found.")
    return {"trip": item}


@router.delete("/user/trips/history/{history_id}")
async def user_trip_history_remove(history_id: str, user: dict = Depends(get_current_user)):
    """Delete a single entry from the signed-in user's search history."""
    deleted = delete_history_item(user["id"], history_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Trip history entry not found.")
    return {"deleted": True}


@router.delete("/user/trips/history")
async def user_trip_history_clear(user: dict = Depends(get_current_user)):
    """Clear all trip search history for the signed-in user."""
    removed = clear_trip_history(user["id"])
    return {"cleared": removed}


@router.get("/packing/trips")
async def packing_trips(user: dict = Depends(get_current_user)):
    """List all trips for which the signed-in user has saved packing lists."""
    return {"trips": list_user_packing_trips(user["id"])}


@router.get("/packing")
async def get_packing(trip_key: str = "default", user: dict = Depends(get_current_user)):
    """Load the signed-in user's saved packing lists for a trip."""
    saved = get_packing_lists(user["id"], trip_key)
    return {"saved": saved}


@router.put("/packing")
async def put_packing(request: PackingSaveRequest, user: dict = Depends(get_current_user)):
    """Save the signed-in user's packing lists for a trip."""
    saved = save_packing_lists(
        user["id"],
        request.trip_key,
        request.trip_label,
        [cat.model_dump() for cat in request.lists],
    )
    return {"saved": saved}
