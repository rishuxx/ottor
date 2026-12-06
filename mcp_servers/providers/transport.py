import json
import math
from pathlib import Path

from mcp_servers.geo import geocode, road_distance_km
from mcp_servers.pricing import rates
from mcp_servers.providers.irctc import (
    bus_booking_links,
    flight_booking_links,
    nearby_stations,
    search_trains_between_places,
    train_booking_links,
)

AIRPORTS_FILE = Path(__file__).resolve().parents[2] / "data" / "indian_airports.json"
AIRPORTS = json.loads(AIRPORTS_FILE.read_text(encoding="utf-8"))

SLEEPER_CLASSES = {"SL", "2S"}
AC_CLASSES = {"3A", "3E", "CC", "2A", "1A", "FC", "EC"}
CLASS_PRIORITY = {"SL": 0, "2S": 1, "3E": 2, "3A": 3, "CC": 4, "2A": 5, "FC": 6, "EC": 7, "1A": 8}


def round_50(value: float) -> int:
    return int(round(value / 50) * 50)


def make_option(
    mode: str,
    name: str,
    hours: float,
    low: float,
    high: float,
    note: str,
    *,
    services: list[dict] | None = None,
    legs: list[dict] | None = None,
    schedules: list[dict] | None = None,
    booking_links: list[dict] | None = None,
    is_live: bool = False,
):
    opt = {
        "mode": mode,
        "name": name,
        "duration_hours": round(hours, 1),
        "price_min": round_50(low),
        "price_max": round_50(high),
        "note": note,
        "is_live": is_live,
    }
    if services:
        opt["services"] = services
    if legs:
        opt["legs"] = legs
    if schedules:
        opt["schedules"] = schedules
    if booking_links:
        opt["booking_links"] = booking_links
    return opt


def _format_train_services(trains: list[dict], target_classes: set[str] | None = None) -> list[dict]:
    services = []
    for tr in trains:
        fares = tr.get("class_fares") or []
        matched_fares = sorted(
            [f for f in fares if not target_classes or f["class"] in target_classes],
            key=lambda f: CLASS_PRIORITY.get(f["class"], 99),
        )
        if target_classes and not matched_fares:
            continue

        chosen = matched_fares[0] if matched_fares else (
            min(fares, key=lambda f: CLASS_PRIORITY.get(f["class"], 99)) if fares else None
        )
        services.append({
            "number": tr["train_no"],
            "name": tr["train_name"],
            "from_stn_code": tr["from_stn_code"],
            "from_stn_name": tr["from_stn_name"],
            "to_stn_code": tr["to_stn_code"],
            "to_stn_name": tr["to_stn_name"],
            "departure": tr["departure"],
            "arrival": tr["arrival"],
            "duration": tr["travel_time"],
            "duration_hours": tr.get("duration_hours"),
            "runs_on": tr.get("runs_on") or [],
            "class_code": chosen["class"] if chosen else "SL",
            "price_inr": chosen["total_fare"] if chosen else tr.get("min_fare") or 0,
            "all_classes": [
                {"class": f["class"], "price_inr": f["total_fare"], "estimated": f.get("estimated", False)}
                for f in (matched_fares or fares)
            ],
            "estimated": chosen.get("estimated", False) if chosen else True,
            "irctc_url": tr["irctc_url"],
            "ixigo_url": tr.get("ixigo_url"),
            "makemytrip_url": tr["makemytrip_url"],
            "confirmtkt_url": tr["confirmtkt_url"],
        })
    return services


def _build_direct_train_options(
    trains: list[dict],
    origin_station: dict,
    dest_station: dict,
    travel_date: str | None,
) -> list[dict]:
    links_dict = train_booking_links(
        origin_station["station_code"],
        dest_station["station_code"],
        travel_date,
        from_name=origin_station.get("station_name"),
        to_name=dest_station.get("station_name"),
    )
    route_links = [
        {"label": "Book on ixigo", "partner": "ixigo", "url": links_dict["ixigo_url"]},
        {"label": "IRCTC", "partner": "irctc", "url": links_dict["irctc_url"]},
        {"label": "MakeMyTrip", "partner": "makemytrip", "url": links_dict["makemytrip_url"]},
        {"label": "ConfirmTkt", "partner": "confirmtkt", "url": links_dict["confirmtkt_url"]},
    ]
    options = []

    sleeper_svcs = _format_train_services(trains, SLEEPER_CLASSES)
    if sleeper_svcs:
        prices = [s["price_inr"] for s in sleeper_svcs if s["price_inr"] > 0]
        hours = [s["duration_hours"] for s in sleeper_svcs if s.get("duration_hours")]
        avg_h = sum(hours) / len(hours) if hours else 8.0
        options.append(make_option(
            "train",
            "Train (Sleeper)",
            avg_h,
            min(prices) if prices else 200,
            max(prices) if prices else 400,
            f"{len(sleeper_svcs)} live train(s) · {origin_station['station_code']} → {dest_station['station_code']}",
            services=sleeper_svcs[:6],
            booking_links=route_links,
            is_live=True,
        ))

    ac_svcs = _format_train_services(trains, AC_CLASSES)
    if ac_svcs:
        prices = [s["price_inr"] for s in ac_svcs if s["price_inr"] > 0]
        hours = [s["duration_hours"] for s in ac_svcs if s.get("duration_hours")]
        avg_h = sum(hours) / len(hours) if hours else 8.0
        options.append(make_option(
            "train",
            "Train (3AC / AC)",
            avg_h,
            min(prices) if prices else 500,
            max(prices) if prices else 1200,
            f"{len(ac_svcs)} live AC/Chair Car train(s) · {origin_station['station_code']} → {dest_station['station_code']}",
            services=ac_svcs[:6],
            booking_links=route_links,
            is_live=True,
        ))

    if not options:
        all_svcs = _format_train_services(trains, None)
        prices = [s["price_inr"] for s in all_svcs if s["price_inr"] > 0]
        hours = [s["duration_hours"] for s in all_svcs if s.get("duration_hours")]
        avg_h = sum(hours) / len(hours) if hours else 8.0
        options.append(make_option(
            "train",
            "Train (Direct)",
            avg_h,
            min(prices) if prices else 300,
            max(prices) if prices else 900,
            f"{len(all_svcs)} live train(s) · {origin_station['station_code']} → {dest_station['station_code']}",
            services=all_svcs[:6],
            booking_links=route_links,
            is_live=True,
        ))

    return options


def _build_multileg_route(
    stops: list[str],
    travelers: int,
    start_date: str | None,
) -> dict | None:
    """
    Validates a candidate hub chain [origin, hub1, ..., destination] against live IRCTC
    trains and road bus connections. Returns a connected route dict or None if broken.
    """
    legs = []
    total_min = 0
    total_max = 0
    total_hours = 0.0
    train_leg_count = 0

    for i in range(len(stops) - 1):
        a, b = stops[i].strip(), stops[i + 1].strip()
        if not a or not b or a.lower() == b.lower():
            continue

        train_res = search_trains_between_places(a, b, adults=travelers, travel_date=start_date)
        trains = train_res.get("trains") or []
        if trains:
            train_leg_count += 1
            svcs = _format_train_services(trains, None)
            # Pick cheapest non-zero fare across classes for min, and AC/FC fare for max.
            all_class_prices = [
                c["price_inr"]
                for s in svcs
                for c in (s.get("all_classes") or [])
                if c.get("price_inr", 0) > 0
            ]
            leg_min = min(all_class_prices) if all_class_prices else 200 * travelers
            leg_max = max(all_class_prices) if all_class_prices else 600 * travelers
            durations = [s["duration_hours"] for s in svcs if s.get("duration_hours")]
            leg_hours = min(durations) if durations else 4.0

            o_stn = train_res.get("origin_station") or {}
            d_stn = train_res.get("destination_station") or {}
            o_code = o_stn.get("station_code") or a
            d_code = d_stn.get("station_code") or b
            links_dict = train_booking_links(
                o_code,
                d_code,
                start_date,
                from_name=o_stn.get("station_name") or a,
                to_name=d_stn.get("station_name") or b,
            )

            legs.append({
                "mode": "train",
                "from": f"{a} ({o_code})",
                "to": f"{b} ({d_code})",
                "duration_hours": round(leg_hours, 1),
                "price_min": round_50(leg_min),
                "price_max": round_50(leg_max),
                "note": f"{len(svcs)} train(s) found between {o_code} and {d_code}",
                "services": svcs[:4],
                "booking_links": [
                    {"label": "Book on ixigo", "partner": "ixigo", "url": links_dict["ixigo_url"]},
                    {"label": "IRCTC", "partner": "irctc", "url": links_dict["irctc_url"]},
                    {"label": "MakeMyTrip", "partner": "makemytrip", "url": links_dict["makemytrip_url"]},
                    {"label": "ConfirmTkt", "partner": "confirmtkt", "url": links_dict["confirmtkt_url"]},
                ],
            })
            total_min += leg_min
            total_max += leg_max
            total_hours += leg_hours + 0.75  # buffer for transfer
        else:
            km = road_distance_km(a, b)
            if km is None or km > 450:
                return None
            leg_hours = max(0.5, km / rates.BUS_SPEED)
            low_r, high_r = rates.GOVT_BUS
            cab_low, _ = rates.CAB
            leg_min = max(50 * travelers, low_r * km * travelers)
            leg_max = max(leg_min, max(high_r * km * travelers, cab_low * km * math.ceil(travelers / 4)))
            legs.append({
                "mode": "bus",
                "from": a,
                "to": b,
                "distance_km": round(km),
                "duration_hours": round(leg_hours, 1),
                "price_min": round_50(leg_min),
                "price_max": round_50(leg_max),
                "note": f"No direct train ({round(km)} km) — connect via Bus / Cab",
                "booking_links": bus_booking_links(a, b, start_date),
            })
            total_min += leg_min
            total_max += leg_max
            total_hours += leg_hours + 0.5

    if train_leg_count == 0 or len(legs) < 2:
        return None

    hubs = stops[1:-1]
    has_bus_leg = any(leg["mode"] == "bus" for leg in legs)
    label_prefix = "Train + Bus Route" if has_bus_leg else "Connecting Train Route"
    option_name = f"{label_prefix} (via {' → '.join(hubs)})"

    # Summarize real train numbers across legs in the card note.
    train_highlights = []
    for leg in legs:
        if leg["mode"] == "train" and leg.get("services"):
            top = leg["services"][0]
            train_highlights.append(f"#{top['number']} {top['name']}")
        else:
            train_highlights.append(f"Bus ({leg['from']} → {leg['to']})")

    return make_option(
        "train",
        option_name,
        total_hours,
        total_min,
        total_max,
        " → ".join(train_highlights),
        legs=legs,
        booking_links=legs[0].get("booking_links"),
        is_live=True,
    )


def _fallback_hub_chains(nearby_dest: list[dict], nearby_orig: list[dict]) -> list[list[str]]:
    """Deterministic hub candidates from RapidAPI nearby stations if LLM hub discovery returns empty."""
    # Prefer major railheads/cities (e.g. airport cities or junctions 35-140km away)
    major = [
        s["station_name"].title()
        for s in nearby_dest
        if (s.get("station_name") or "").strip().lower() in AIRPORTS
        and 30 <= float(s.get("distance_km") or 0) <= 150
    ]
    railheads = [
        s["station_name"].title()
        for s in nearby_dest
        if 35 <= float(s.get("distance_km") or 0) <= 120 and s.get("station_name")
    ]
    seen: set[str] = set()
    clean: list[str] = []
    for name in major + railheads:
        key = name.lower()
        if key not in seen:
            seen.add(key)
            clean.append(name)

    chains: list[list[str]] = []
    if major and railheads and major[0].lower() != railheads[0].lower():
        chains.append([major[0], railheads[0]])
    for h in clean[:2]:
        chains.append([h])
    return chains[:3]


def compare_transport(
    origin: str,
    destination: str,
    travelers: int = 1,
    start_date: str | None = None,
    via_routes: list[list[str]] | None = None,
) -> dict:
    km = road_distance_km(origin, destination)
    if km is None:
        return {"error": f"Could not find distance between {origin} and {destination}"}

    vehicles = math.ceil(travelers / 4)
    options = []

    # 1. Live Indian Railways check
    direct_res = search_trains_between_places(origin, destination, adults=travelers, travel_date=start_date)
    origin_station = direct_res.get("origin_station")
    dest_station = direct_res.get("destination_station")
    direct_trains = direct_res.get("trains") or []
    live_api_ok = direct_res.get("ok", False)

    direct_train_available = bool(direct_trains)
    train_notice = None
    nearby_origin = []
    nearby_destination = []

    if direct_trains and origin_station and dest_station:
        options.extend(_build_direct_train_options(direct_trains, origin_station, dest_station, start_date))
        if direct_res.get("dated_matched") is False and start_date:
            train_notice = (
                f"No trains run on exact date {start_date}; showing regular corridor trains "
                f"between {origin_station['station_code']} and {dest_station['station_code']}."
            )
    else:
        if live_api_ok and origin_station and dest_station:
            train_notice = (
                f"No direct train found between {origin_station['station_name']} ({origin_station['station_code']}) "
                f"and {dest_station['station_name']} ({dest_station['station_code']})."
            )
            nearby_origin = nearby_stations(origin_station["station_code"], km=150, limit=30)
            nearby_destination = nearby_stations(dest_station["station_code"], km=150, limit=50)

        candidate_chains = list(via_routes or [])
        if not candidate_chains and live_api_ok:
            candidate_chains = _fallback_hub_chains(nearby_destination, nearby_origin)

        # Build valid connecting multi-leg routes
        seen_names = set()
        built_multileg = 0
        for hubs in candidate_chains:
            if not hubs:
                continue
            stops = [origin, *hubs, destination]
            multileg = _build_multileg_route(stops, travelers, start_date)
            if multileg and multileg["name"] not in seen_names:
                seen_names.add(multileg["name"])
                options.append(multileg)
                built_multileg += 1

        # If LLM chains yielded nothing, also try deterministic nearby-station fallback chains
        if built_multileg == 0 and via_routes and live_api_ok:
            for hubs in _fallback_hub_chains(nearby_destination, nearby_origin):
                stops = [origin, *hubs, destination]
                multileg = _build_multileg_route(stops, travelers, start_date)
                if multileg and multileg["name"] not in seen_names:
                    seen_names.add(multileg["name"])
                    options.append(multileg)
                    built_multileg += 1

        # Fallback only if live IRCTC API failed / key missing (never pretend direct trains exist if API confirmed 0).
        if not live_api_ok and 50 <= km <= 2500:
            speed = rates.TRAIN_SPEED_LONG if km > rates.LONG_TRAIN_KM else rates.TRAIN_SPEED_SHORT
            hours = km / speed
            low, high = rates.TRAIN_SLEEPER
            fallback_links = [
                {"label": "Check on IRCTC", "partner": "irctc", "url": "https://www.irctc.co.in/nget/train-search"}
            ]
            options.append(make_option(
                "train",
                "Train (Sleeper)",
                hours,
                low * km * travelers,
                high * km * travelers,
                "Estimated fare (live rail lookup unavailable)",
                booking_links=fallback_links,
            ))
            low, high = rates.TRAIN_3AC
            options.append(make_option(
                "train",
                "Train (3AC)",
                hours,
                low * km * travelers,
                high * km * travelers,
                "Estimated fare (live rail lookup unavailable)",
                booking_links=fallback_links,
            ))

    # 2. Buses (with RedBus & MakeMyTrip deep-links + schedule windows)
    if km <= 1200:
        hours = km / rates.BUS_SPEED
        b_links = bus_booking_links(origin, destination, start_date)
        hrs_int = int(hours)
        mins_int = int(round((hours - hrs_int) * 60))
        dur_label = f"{hrs_int}h {mins_int:02d}m"
        low, high = rates.GOVT_BUS
        options.append(make_option(
            "bus",
            "Government bus",
            hours,
            low * km * travelers,
            high * km * travelers,
            f"State Transport / Ordinary & Express · {origin} → {destination}",
            schedules=[
                {"label": "Morning Express", "timing": "06:30 – 08:30 dep", "duration": dur_label, "operator": "State Roadways / HRTC / MSRTC"},
                {"label": "Afternoon / Night", "timing": "14:00 & 21:00 dep", "duration": dur_label, "operator": "Govt Express Bus"},
            ],
            booking_links=b_links,
        ))
        low, high = rates.PRIVATE_AC_BUS
        options.append(make_option(
            "bus",
            "Private AC sleeper bus",
            hours,
            low * km * travelers,
            high * km * travelers,
            f"Volvo / AC Seater & Sleeper · {origin} → {destination}",
            schedules=[
                {"label": "Overnight AC Sleeper", "timing": "19:30 – 22:30 dep", "duration": dur_label, "operator": "Volvo / Zingbus / Private Operators"},
                {"label": "Day AC Seater", "timing": "08:00 – 10:30 dep", "duration": dur_label, "operator": "AC Semi-Sleeper"},
            ],
            booking_links=b_links,
        ))

    # 3. Cab & Self-drive
    if km <= 800:
        low, high = rates.CAB
        options.append(make_option(
            "cab",
            "Cab",
            km / rates.ROAD_SPEED,
            low * km * vehicles,
            high * km * vehicles,
            f"{vehicles} private cab(s) · flexible pickup anytime · door to door",
        ))

    if km <= 1000:
        low, high = rates.SELF_DRIVE
        options.append(make_option(
            "self_drive",
            "Self-drive",
            km / rates.ROAD_SPEED,
            low * km * vehicles,
            high * km * vehicles,
            "Fuel and tolls included · depart on your own schedule",
        ))

    # 4. Flights (with IATA codes + MakeMyTrip & Google Flights deep-links + schedule info)
    orig_iata = AIRPORTS.get(origin.strip().lower())
    dest_iata = AIRPORTS.get(destination.strip().lower())
    if km > 250 or (orig_iata and dest_iata and orig_iata != dest_iata):
        per_person = rates.FLIGHT_BASE + rates.FLIGHT_PER_KM * km
        air_hours = 0.75 + km / 1000
        hours = air_hours + rates.AIRPORT_TIME_HOURS
        has_airports = bool(orig_iata and dest_iata)
        if has_airports:
            note = f"Fastest ({orig_iata} → {dest_iata}), includes airport check-in & transit"
            route_lbl = f"{origin} ({orig_iata}) → {destination} ({dest_iata})"
        else:
            hours += 1.5
            note = "Via nearest airport, may need extra local travel"
            route_lbl = f"Nearest airport to {origin} → {destination}"
        f_links = flight_booking_links(
            origin,
            destination,
            origin_iata=orig_iata,
            dest_iata=dest_iata,
            travel_date=start_date,
            travelers=travelers,
        )
        air_h = int(air_hours)
        air_m = int(round((air_hours - air_h) * 60))
        options.append(make_option(
            "flight",
            "Flight",
            hours,
            per_person * travelers,
            per_person * travelers * rates.FLIGHT_HIGH_MULTIPLIER,
            note,
            schedules=[
                {"label": route_lbl, "timing": "Morning & Evening slots", "duration": f"~{air_h}h {air_m:02d}m flight (+airport time)", "operator": "IndiGo / Air India / Alliance Air"},
            ],
            booking_links=f_links,
        ))

    # Filter nearby stations to meaningful junctions (>= 25 km away) for LLM hub prompt
    meaningful_orig = [s for s in nearby_origin if float(s.get("distance_km") or 0) >= 20][:6]
    meaningful_dest = [s for s in nearby_destination if float(s.get("distance_km") or 0) >= 25][:8]

    origin_coords = geocode(origin)
    dest_coords = geocode(destination)

    return {
        "origin": origin,
        "destination": destination,
        "origin_coords": {"lat": origin_coords[0], "lon": origin_coords[1]} if origin_coords else None,
        "destination_coords": {"lat": dest_coords[0], "lon": dest_coords[1]} if dest_coords else None,
        "distance_km": round(km),
        "travelers": travelers,
        "start_date": start_date,
        "price_basis": "One way, total for all travelers (live rail fares where available)",
        "direct_train_available": direct_train_available,
        "train_notice": train_notice,
        "origin_station": origin_station,
        "destination_station": dest_station,
        "nearby_origin_stations": meaningful_orig,
        "nearby_destination_stations": meaningful_dest,
        "options": options,
    }
