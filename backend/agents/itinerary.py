from backend.llm.provider import get_structured_llm
from backend.models.plan import Itinerary
from backend.prompts.itinerary_prompt import itinerary_prompt

INDOOR_TYPES = {"museum", "palace", "monument"}
OUTDOOR_TYPES = {"beach", "viewpoint", "fort", "castle", "attraction"}


def describe_place(place: dict) -> str:
    place_type = place.get("type") or "place"
    if place_type in INDOOR_TYPES:
        setting = "indoor"
    elif place_type in OUTDOOR_TYPES:
        setting = "outdoor"
    else:
        setting = "indoor or outdoor"
    return f"- {place['name']} ({place_type}, {setting})"


async def itinerary_agent(state: dict) -> dict:
    trip = state["trip"]
    weather = [
        f"Day {i + 1} ({d['date']}): {d['condition']}, rain {d['rain_chance_pct']}%"
        for i, d in enumerate(state.get("weather", {}).get("forecast", []))
    ]
    places = [describe_place(p) for p in state.get("activities", {}).get("places", [])]

    selected_name = state.get("selected_transport") or state.get("budget", {}).get("transport_option")
    transport_desc = selected_name
    for opt in state.get("transport", {}).get("options", []):
        if opt.get("name") == selected_name:
            if opt.get("legs"):
                leg_text = " -> ".join(
                    f"{leg['mode'].title()} ({leg['from']} to {leg['to']}"
                    + (f", #{leg['services'][0]['number']} {leg['services'][0]['name']}" if leg.get("services") else "")
                    + ")"
                    for leg in opt["legs"]
                )
                transport_desc = f"{selected_name}: {leg_text}"
            elif opt.get("services"):
                top = opt["services"][0]
                transport_desc = f"{selected_name} (e.g. #{top['number']} {top['name']}, {top['departure']}–{top['arrival']})"
            break

    chain = itinerary_prompt | get_structured_llm(Itinerary)
    result = await chain.ainvoke({
        "days": trip["days"],
        "trip": trip,
        "interests": ", ".join(trip.get("interests") or []) or "general sightseeing",
        "transport": transport_desc,
        "hotel": state.get("chosen_hotel", {}).get("name"),
        "weather": weather or "Not available",
        "places": "\n".join(places) or "Not available, suggest general local experiences",
    })
    return {"itinerary": [day.model_dump() for day in result.days]}
