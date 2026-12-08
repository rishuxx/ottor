from datetime import date

from backend.guardrails.india_check import is_indian_place
from backend.guardrails.input_checks import check_trip_limits
from backend.llm.provider import get_structured_llm
from backend.models.trip_query import Mode, ParseResult, TripQuery
from backend.prompts.parser_prompt import parser_prompt

REQUIRED_FIELDS = {
    "full_trip": ["origin", "destination", "days"],
    "transport": ["origin", "destination"],
    "hotels": ["destination"],
    "weather": ["destination"],
    "activities": ["destination"],
    "budget": ["origin", "destination", "days"],
}

QUESTIONS = {
    "origin": "Where are you starting from?",
    "destination": "Where do you want to go?",
    "days": "How many days is the trip?",
}


def find_missing(trip: TripQuery, mode: Mode) -> list[str]:
    return [field for field in REQUIRED_FIELDS[mode] if not getattr(trip, field)]


def _apply_user_memory(trip: TripQuery, query: str, user_memory: dict | None) -> list[str]:
    """Fill missing trip fields from the signed-in user's saved travel memory."""
    if not user_memory or not user_memory.get("auto_apply", True):
        return []

    applied: list[str] = []
    q_lower = (query or "").lower()

    home_city = (user_memory.get("home_city") or "").strip()
    if not trip.origin and home_city:
        if not trip.destination or home_city.lower() != trip.destination.lower():
            trip.origin = home_city
            applied.append(f"Origin: {home_city}")

    saved_style = (user_memory.get("travel_style") or "").strip().lower()
    style_keywords = ("budget", "cheap", "backpack", "luxury", "premium", "5-star", "mid")
    if saved_style in ("budget", "luxury") and trip.travel_style == "mid":
        if not any(k in q_lower for k in style_keywords):
            trip.travel_style = saved_style
            applied.append(f"Style: {saved_style}")

    typical_budget = user_memory.get("typical_budget_inr")
    if not trip.budget_inr and typical_budget and int(typical_budget) > 0:
        trip.budget_inr = int(typical_budget)
        applied.append(f"Budget: ₹{int(typical_budget):,}")

    default_travelers = user_memory.get("default_travelers")
    traveler_keywords = ("solo", "alone", "1 person", "one person", "myself", "people", "traveler", "friends", "family", "couple")
    if trip.travelers == 1 and default_travelers and int(default_travelers) > 1:
        if not any(k in q_lower for k in traveler_keywords):
            trip.travelers = int(default_travelers)
            applied.append(f"Travelers: {int(default_travelers)}")

    fav_interests = user_memory.get("favorite_interests") or []
    if not trip.interests and fav_interests:
        chosen = [str(i).strip() for i in fav_interests if str(i).strip()][:4]
        if chosen:
            trip.interests = chosen
            applied.append(f"Interests: {', '.join(chosen[:2])}")

    return applied


def parse_query(query: str, mode: Mode, user_memory: dict | None = None) -> ParseResult:
    result, _ = _parse_with_memory(query, mode, user_memory)
    return result


def _parse_with_memory(query: str, mode: Mode, user_memory: dict | None = None) -> tuple[ParseResult, list[str]]:
    chain = parser_prompt | get_structured_llm(TripQuery)
    trip = chain.invoke({"query": query, "today": date.today().isoformat()})
    applied = _apply_user_memory(trip, query, user_memory)

    places = [p for p in (trip.origin, trip.destination) if p]
    not_india = [p for p in places if not is_indian_place(p)]
    if not_india:
        return (
            ParseResult(
                mode=mode,
                trip=trip,
                needs_clarification=True,
                question=f"Sorry, we only plan trips within India. Not supported: {', '.join(not_india)}.",
            ),
            applied,
        )

    limit_problem = check_trip_limits(trip)
    if limit_problem:
        return (
            ParseResult(mode=mode, trip=trip, needs_clarification=True, question=limit_problem),
            applied,
        )

    missing = find_missing(trip, mode)
    if missing:
        return (
            ParseResult(
                mode=mode,
                trip=trip,
                missing_fields=missing,
                needs_clarification=True,
                question=" ".join(QUESTIONS[f] for f in missing),
            ),
            applied,
        )

    return ParseResult(mode=mode, trip=trip), applied


def parser_agent(state: dict) -> dict:
    """LangGraph node: turns the query into a trip dict, enriched by per-user memory."""
    result, applied = _parse_with_memory(
        state["query"],
        state["mode"],
        state.get("user_memory"),
    )
    return {
        "trip": result.trip.model_dump(),
        "needs_clarification": result.needs_clarification,
        "question": result.question,
        "memory_applied": applied,
    }
