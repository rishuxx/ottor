from backend.llm.provider import get_structured_llm
from backend.models.plan import TransitHubPlan, TransportChoice
from backend.prompts.transport_prompt import hub_discovery_prompt, transport_prompt
from backend.tools.mcp_client import call_tool


def _summarize_options_for_llm(options: list[dict]) -> list[dict]:
    """Ultra-compact summary so the LLM stays well within Groq's 8k TPM limit."""
    summary = []
    for opt in options:
        item = {
            "name": opt["name"],
            "mode": opt["mode"],
            "hrs": opt["duration_hours"],
            "round_trip_est": opt["price_min"] + opt["price_max"],
        }
        if opt.get("services"):
            top = opt["services"][0]
            item["sample_train"] = f"#{top['number']} {top['name']} ({top.get('departure')}-{top.get('arrival')}, ₹{top.get('price_inr')})"
        elif opt.get("legs"):
            item["route"] = " -> ".join(
                (f"#{leg['services'][0]['number']} {leg['services'][0]['name']}" if leg.get("services") else f"Bus {leg['from']}-{leg['to']}")
                for leg in opt["legs"]
            )
        summary.append(item)
    return summary


def _pick_budget_fallback(options: list[dict], budget_inr: int | None, style: str = "mid") -> TransportChoice:
    if budget_inr:
        within = [o for o in options if (o["price_min"] + o["price_max"]) <= budget_inr * 0.5]
        pool = within or options
    else:
        pool = options

    # Prefer connecting/direct train over bus when mid/budget fits
    train_pool = [o for o in pool if o["mode"] == "train"]
    if train_pool and style != "luxury":
        chosen = min(train_pool, key=lambda o: o["price_min"])
    else:
        chosen = min(pool, key=lambda o: o["price_min"])

    return TransportChoice(
        option_name=chosen["name"],
        reason=f"Best value option fitting your trip budget ({chosen['note']}).",
    )


async def transport_agent(state: dict) -> dict:
    trip = state["trip"]
    if not trip.get("origin") or not trip.get("destination"):
        return {"errors": ["Transport: origin and destination required"]}

    tool_args = {
        "origin": trip["origin"],
        "destination": trip["destination"],
        "travelers": trip["travelers"],
        "start_date": trip.get("start_date"),
    }
    result = await call_tool("compare_transport_options", tool_args)
    if "error" in result or not result.get("options"):
        return {"transport": result, "errors": [f"Transport: {result.get('error', 'no options')}"]}

    # Only call LLM hub discovery if deterministic nearby-station routing found 0 connecting routes.
    has_multileg = any(o.get("legs") for o in result["options"])
    if result.get("direct_train_available") is False and result.get("origin_station") and not has_multileg:
        try:
            hub_chain = hub_discovery_prompt | get_structured_llm(TransitHubPlan)
            nearby_orig = [
                f"{s.get('station_name')} ({s.get('station_code')})"
                for s in result.get("nearby_origin_stations", [])[:4]
            ]
            nearby_dest = [
                f"{s.get('station_name')} ({s.get('station_code')})"
                for s in result.get("nearby_destination_stations", [])[:4]
            ]
            hub_plan = await hub_chain.ainvoke({
                "origin": trip["origin"],
                "destination": trip["destination"],
                "nearby_origin": ", ".join(nearby_orig) or "none",
                "nearby_destination": ", ".join(nearby_dest) or "none",
            })
            if hub_plan.routes:
                enriched_result = await call_tool(
                    "compare_transport_options",
                    {**tool_args, "via_routes": hub_plan.routes[:3]},
                )
                if "error" not in enriched_result and enriched_result.get("options"):
                    result = enriched_result
        except Exception:
            pass

    names = [option["name"] for option in result["options"]]
    try:
        chain = transport_prompt | get_structured_llm(TransportChoice)
        choice = await chain.ainvoke({
            "trip": {
                "origin": trip.get("origin"),
                "destination": trip.get("destination"),
                "days": trip.get("days"),
                "travelers": trip.get("travelers"),
                "budget_inr": trip.get("budget_inr"),
                "travel_style": trip.get("travel_style"),
            },
            "options": _summarize_options_for_llm(result["options"]),
        })
        if choice.option_name not in names:
            choice = _pick_budget_fallback(result["options"], trip.get("budget_inr"), trip.get("travel_style", "mid"))
    except Exception:
        choice = _pick_budget_fallback(result["options"], trip.get("budget_inr"), trip.get("travel_style", "mid"))

    return {"transport": result, "recommended_transport": choice.model_dump()}
