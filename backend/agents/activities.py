from backend.llm.provider import get_structured_llm
from backend.models.plan import DestinationGuide, PlaceList
from backend.prompts.places_prompt import destination_guide_prompt, places_prompt
from backend.tools.mcp_client import call_tool


async def suggest_with_llm(city: str) -> dict:
    """Last fallback when the map and our curated list have nothing."""
    chain = places_prompt | get_structured_llm(PlaceList)
    result = await chain.ainvoke({"city": city})
    places = [{"name": name, "type": "suggested"} for name in result.places[:8]]
    return {"city": city, "source": "AI suggestions (please verify)", "places": places}


async def _attach_images(places: list[dict], city: str) -> tuple[list[dict], dict | None]:
    """Fetch verified real photos and coordinates for places via the places MCP server."""
    if not places:
        return places, None
    try:
        items = [
            {
                "name": place["name"],
                "image_query": place.get("image_query") or f"{place['name']} {city}",
                **({"lat": place["lat"], "lon": place["lon"]} if place.get("lat") is not None and place.get("lon") is not None else {}),
            }
            for place in places
        ]
        res = await call_tool("search_place_images", {"items": items, "city": city})
        images = res.get("images") or {}
        coords = res.get("coords") or {}
        city_coords = res.get("city_coords")
    except Exception:
        return places, None

    enriched = []
    for place in places:
        item = dict(place)
        url = images.get(place["name"])
        if url:
            item["image_url"] = url
        pt = coords.get(place["name"])
        if pt and ("lat" not in item or "lon" not in item):
            item["lat"] = pt["lat"]
            item["lon"] = pt["lon"]
        enriched.append(item)
    return enriched, city_coords


async def activities_agent(state: dict) -> dict:
    trip = state["trip"]
    city = trip["destination"]
    result = await call_tool("search_attractions", {"city": city, "limit": 10})
    grounded_places = result.get("places") or []

    # Try enriching into a full Visual Destination Guide (overview, Why Visit, Pro Tip, image queries, follow-ups)
    try:
        guide_chain = destination_guide_prompt | get_structured_llm(DestinationGuide)
        grounded_text = "\n".join(
            f"- {p['name']} ({p.get('type', 'attraction')})" for p in grounded_places
        ) or "None found in map index — suggest well-known real highlights for this destination."
        guide = await guide_chain.ainvoke({
            "city": city,
            "travel_style": trip.get("travel_style") or "mid",
            "interests": ", ".join(trip.get("interests") or []) or "general sightseeing, local culture & food",
            "days": trip.get("days") or "flexible",
            "grounded_places": grounded_text,
        })
        places = [h.model_dump() for h in guide.highlights[:8]]
        # Preserve grounded OSM coordinates when highlight name matches
        grounded_coords = {
            p["name"].lower(): (p["lat"], p["lon"])
            for p in grounded_places
            if p.get("lat") is not None and p.get("lon") is not None
        }
        for p in places:
            match = grounded_coords.get(p["name"].lower())
            if match:
                p["lat"], p["lon"] = match
        places, city_coords = await _attach_images(places, city)
        source = result.get("source") or "AI Travel Concierge (please verify)"
        payload = {
            "city": city,
            "source": source,
            "overview": guide.overview,
            "places": places,
            "follow_up_questions": guide.follow_up_questions[:2],
        }
        if city_coords:
            payload["city_coords"] = city_coords
        return {"activities": payload}
    except Exception as guide_err:
        if grounded_places:
            places, city_coords = await _attach_images(grounded_places, city)
            payload = {**result, "places": places}
            if city_coords:
                payload["city_coords"] = city_coords
            return {"activities": payload}
        try:
            fallback = await suggest_with_llm(city)
        except Exception as e:
            return {"activities": result, "errors": [f"Activities: {e}"]}
        if not fallback["places"]:
            return {"activities": fallback, "errors": [f"Activities: no places found ({guide_err})"]}
        fallback["places"], city_coords = await _attach_images(fallback["places"], city)
        if city_coords:
            fallback["city_coords"] = city_coords
        return {"activities": fallback}
