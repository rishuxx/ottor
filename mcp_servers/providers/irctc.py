import re
from datetime import datetime
from urllib.parse import quote_plus

import requests

from mcp_servers.cache import ONE_DAY, ONE_HOUR, cached
from mcp_servers.pricing import rates
from mcp_servers.settings import HTTP_TIMEOUT, RAPIDAPI_IRCTC_HOST, RAPIDAPI_KEY

BASE_URL = f"https://{RAPIDAPI_IRCTC_HOST}"
IRCTC_SEARCH_URL = "https://www.irctc.co.in/nget/train-search"

# Avoid picking suburban halts / similarly named villages over main stations.
_LOW_PRIORITY_WORDS = ("local", "road", "halt", "town", "ph ", "cabin", "outer")


def _headers() -> dict:
    return {
        "X-RapidAPI-Key": RAPIDAPI_KEY or "",
        "X-RapidAPI-Host": RAPIDAPI_IRCTC_HOST,
    }


def is_configured() -> bool:
    return bool(RAPIDAPI_KEY)


def _api_get(path: str, params: dict | None = None) -> dict | None:
    if not is_configured():
        return None
    try:
        resp = requests.get(
            f"{BASE_URL}{path}",
            headers=_headers(),
            params=params or {},
            timeout=min(HTTP_TIMEOUT, 15),
        )
        if resp.status_code != 200:
            return None
        payload = resp.json()
        if isinstance(payload, dict) and payload.get("success"):
            return payload.get("data")
    except (requests.RequestException, ValueError):
        return None
    return None


def _slugify_city(city: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s-]", "", city.strip().lower())
    return re.sub(r"\s+", "-", cleaned).strip("-")


def _parse_date(travel_date: str | None) -> datetime | None:
    if not travel_date:
        return None
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(travel_date.strip(), fmt)
        except ValueError:
            continue
    return None


def train_booking_links(
    from_code: str,
    to_code: str,
    travel_date: str | None = None,
    from_name: str | None = None,
    to_name: str | None = None,
) -> dict:
    dt = _parse_date(travel_date) or datetime.now()
    mmt_date = dt.strftime("%Y%m%d")
    ixigo_date = dt.strftime("%d%m%Y")
    iso_date = dt.strftime("%Y-%m-%d")
    org_label = f"{from_name or from_code} ({from_code})"
    dst_label = f"{to_name or to_code} ({to_code})"
    return {
        "irctc_url": IRCTC_SEARCH_URL,
        "ixigo_url": (
            f"https://www.ixigo.com/search/result/train"
            f"?orgn={quote_plus(from_code)}&dstn={quote_plus(to_code)}"
            f"&orgnName={quote_plus(org_label)}&dstnName={quote_plus(dst_label)}"
            f"&date={ixigo_date}"
        ),
        "makemytrip_url": (
            f"https://www.makemytrip.com/railways/listing"
            f"?date={mmt_date}&srcStn={quote_plus(from_code)}&destStn={quote_plus(to_code)}"
        ),
        "confirmtkt_url": (
            f"https://www.confirmtkt.com/rbooking"
            f"?from={quote_plus(from_code)}&to={quote_plus(to_code)}&date={iso_date}"
        ),
    }


def bus_booking_links(origin: str, destination: str, travel_date: str | None = None) -> list[dict]:
    orig_slug = _slugify_city(origin)
    dest_slug = _slugify_city(destination)
    dt = _parse_date(travel_date) or datetime.now()
    mmt_bus_date = dt.strftime("%d-%m-%Y")
    orig_city = quote_plus(origin.strip().title())
    dest_city = quote_plus(destination.strip().title())
    return [
        {
            "label": "Book on RedBus",
            "partner": "redbus",
            "url": f"https://www.redbus.in/bus-tickets/{orig_slug}-to-{dest_slug}",
        },
        {
            "label": "MakeMyTrip Bus",
            "partner": "makemytrip",
            "url": f"https://www.makemytrip.com/bus/search/{orig_city}/{dest_city}/{mmt_bus_date}",
        },
    ]


def flight_booking_links(
    origin: str,
    destination: str,
    origin_iata: str | None = None,
    dest_iata: str | None = None,
    travel_date: str | None = None,
    travelers: int = 1,
) -> list[dict]:
    dt = _parse_date(travel_date)
    iso_date = dt.strftime("%Y-%m-%d") if dt else datetime.now().strftime("%Y-%m-%d")
    mmt_date = dt.strftime("%d/%m/%Y") if dt else datetime.now().strftime("%d/%m/%Y")
    links = []
    if origin_iata and dest_iata:
        links.append({
            "label": "Book on MakeMyTrip",
            "partner": "makemytrip",
            "url": (
                f"https://www.makemytrip.com/flight/search"
                f"?itinerary={origin_iata}-{dest_iata}-{mmt_date}"
                f"&tripType=O&paxType=A-{max(1, travelers)}_C-0_I-0&cabinClass=E"
            ),
        })
    g_query = quote_plus(f"Flights to {destination} from {origin} on {iso_date}")
    links.append({
        "label": "Google Flights",
        "partner": "google_flights",
        "url": f"https://www.google.com/travel/flights?q={g_query}",
    })
    return links


@cached("irctc_station_ac", 7 * ONE_DAY, should_cache=lambda r: bool(r), empty_ttl_seconds=ONE_HOUR)
def autocomplete_station(query: str) -> list[dict]:
    q = query.strip()
    if len(q) < 2:
        return []
    data = _api_get(f"/autocomplete/station/{quote_plus(q)}", params={"limit": 15})
    if not data:
        return []
    return data.get("results") or []


def _score_station(item: dict, query: str) -> tuple:
    name = (item.get("station_name") or "").strip().lower()
    code = (item.get("station_code") or "").strip().lower()
    q = query.strip().lower()

    if name == q:
        tier = 0
    elif name in (f"new {q}", f"{q} jn", f"{q} central", f"{q} cant jn", f"{q} cantt"):
        tier = 1
    elif name.startswith(f"{q} ") or name.startswith(q):
        tier = 2
    elif code == q:
        tier = 3
    else:
        tier = 4

    penalty = 1 if any(word in name for word in _LOW_PRIORITY_WORDS) else 0
    return (tier, penalty, len(name))


def resolve_station_candidates(place: str, limit: int = 2) -> list[dict]:
    """Resolves a city or station name into top matching Indian Railways station codes."""
    q = place.strip()
    if not q:
        return []

    results = list(autocomplete_station(q))
    # For major cities like Delhi, also query "new delhi" if not already asked.
    if q.lower() == "delhi":
        results.extend(autocomplete_station("new delhi"))

    if not results:
        return []

    dedup: dict[str, dict] = {}
    for item in results:
        code = item.get("station_code")
        if code and code not in dedup:
            dedup[code] = item

    ranked = sorted(dedup.values(), key=lambda it: _score_station(it, q))
    return ranked[:limit]


def resolve_station(place: str) -> dict | None:
    candidates = resolve_station_candidates(place, limit=1)
    return candidates[0] if candidates else None


@cached("irctc_nearby", 7 * ONE_DAY, should_cache=lambda r: bool(r), empty_ttl_seconds=ONE_HOUR)
def nearby_stations(station_code: str, km: int = 150, limit: int = 15) -> list[dict]:
    data = _api_get(f"/station/{quote_plus(station_code)}/nearby", params={"km": km, "limit": limit})
    if not data:
        return []
    return data.get("stations") or []


@cached("irctc_between", 12 * ONE_HOUR, should_cache=lambda r: r is not None, empty_ttl_seconds=ONE_HOUR)
def _fetch_trains_between(from_code: str, to_code: str, date_str: str | None = None) -> list[dict] | None:
    params = {"date": date_str} if date_str else None
    data = _api_get(f"/between/{quote_plus(from_code)}/{quote_plus(to_code)}", params=params)
    if data is None:
        return None
    return data.get("trains") or []


@cached("irctc_fare", 12 * ONE_HOUR, should_cache=lambda r: r is not None, empty_ttl_seconds=ONE_HOUR)
def _fetch_fares_between(from_code: str, to_code: str, adults: int = 1) -> list[dict] | None:
    data = _api_get("/fare", params={"from": from_code, "to": to_code, "adults": max(1, adults)})
    if data is None:
        return None
    return data.get("trains") or []


def _parse_travel_hours(travel_time: str | None) -> float | None:
    if not travel_time:
        return None
    parts = str(travel_time).replace(":", ".").split(".")
    try:
        hrs = int(parts[0])
        mins = int(parts[1]) if len(parts) > 1 else 0
        return round(hrs + mins / 60.0, 1)
    except (ValueError, IndexError):
        return None


def _fallback_fare_for_class(class_code: str, distance_km: float, adults: int) -> int:
    km = max(30.0, float(distance_km or 100.0))
    rate_map = {
        "2S": 0.45,
        "SL": sum(rates.TRAIN_SLEEPER) / 2,
        "CC": 1.8,
        "3E": 1.6,
        "3A": sum(rates.TRAIN_3AC) / 2,
        "FC": 3.0,
        "2A": 2.8,
        "EC": 3.5,
        "1A": 4.8,
    }
    per_km = rate_map.get(class_code.upper(), 1.5)
    raw = per_km * km * max(1, adults)
    return max(50 * max(1, adults), int(round(raw / 10) * 10))


def fetch_trains_and_fares(
    from_code: str,
    to_code: str,
    adults: int = 1,
    travel_date: str | None = None,
) -> dict:
    """Fetches real trains and per-class fares between two station codes."""
    dt = _parse_date(travel_date)
    date_param = dt.strftime("%d-%m-%Y") if dt else None

    trains = _fetch_trains_between(from_code, to_code, date_param)
    dated_matched = True
    if trains is not None and len(trains) == 0 and date_param:
        # Fallback to all-days schedule so user still sees corridor trains + running days.
        trains = _fetch_trains_between(from_code, to_code, None)
        dated_matched = False

    if trains is None:
        return {"ok": False, "trains": [], "dated_matched": dated_matched}

    if not trains:
        return {"ok": True, "trains": [], "dated_matched": dated_matched}

    fare_rows = _fetch_fares_between(from_code, to_code, adults=adults) or []
    fare_by_train = {str(item.get("train_no")): item for item in fare_rows}
    route_km = next(
        (float(item.get("distance_km")) for item in fare_rows if float(item.get("distance_km") or 0) > 0),
        0.0,
    )

    enriched = []
    for tr in trains:
        tno = str(tr.get("train_no") or "").strip()
        from_stn_code = tr.get("from_stn_code") or from_code
        from_stn_name = tr.get("from_stn_name") or from_code
        to_stn_code = tr.get("to_stn_code") or to_code
        to_stn_name = tr.get("to_stn_name") or to_code
        links = train_booking_links(
            from_stn_code,
            to_stn_code,
            travel_date,
            from_name=from_stn_name,
            to_name=to_stn_name,
        )
        fare_info = fare_by_train.get(tno, {})
        distance_km = float(fare_info.get("distance_km") or 0) or route_km
        raw_fares = fare_info.get("fares") or []

        class_fares = []
        for f in raw_fares:
            cls = str(f.get("class") or "").upper()
            total_fare = int(f.get("total_fare") or 0)
            is_estimated = False
            if total_fare <= 0:
                total_fare = _fallback_fare_for_class(cls, distance_km, adults)
                is_estimated = True
            class_fares.append({
                "class": cls,
                "per_adult": int(f.get("per_adult") or round(total_fare / max(1, adults))),
                "total_fare": total_fare,
                "estimated": is_estimated,
            })

        if not class_fares:
            est_km = distance_km or 60.0
            class_fares = [
                {
                    "class": "SL",
                    "per_adult": _fallback_fare_for_class("SL", est_km, 1),
                    "total_fare": _fallback_fare_for_class("SL", est_km, adults),
                    "estimated": True,
                },
                {
                    "class": "3A",
                    "per_adult": _fallback_fare_for_class("3A", est_km, 1),
                    "total_fare": _fallback_fare_for_class("3A", est_km, adults),
                    "estimated": True,
                },
            ]

        fare_totals = [cf["total_fare"] for cf in class_fares if cf["total_fare"] > 0]
        has_live_fare = any(not cf.get("estimated") for cf in class_fares)
        enriched.append({
            "train_no": tno,
            "train_name": (tr.get("train_name") or "").strip(),
            "from_stn_code": tr.get("from_stn_code") or from_code,
            "from_stn_name": tr.get("from_stn_name") or from_code,
            "to_stn_code": tr.get("to_stn_code") or to_code,
            "to_stn_name": tr.get("to_stn_name") or to_code,
            "departure": (tr.get("from_time") or "").replace(".", ":"),
            "arrival": (tr.get("to_time") or "").replace(".", ":"),
            "travel_time": (tr.get("travel_time") or "").replace(".", "h ") + ("m" if tr.get("travel_time") else ""),
            "duration_hours": _parse_travel_hours(tr.get("travel_time")),
            "runs_on": tr.get("runs_on") or [],
            "distance_km": round(distance_km) if distance_km else None,
            "class_fares": class_fares,
            "min_fare": min(fare_totals) if fare_totals else None,
            "max_fare": max(fare_totals) if fare_totals else None,
            "_has_live_fare": has_live_fare,
            **links,
        })

    # Show trains with verified live fares first.
    enriched.sort(key=lambda item: (not item.pop("_has_live_fare", False), item.get("departure") or ""))
    return {"ok": True, "trains": enriched, "dated_matched": dated_matched}


def search_trains_between_places(
    origin: str,
    destination: str,
    adults: int = 1,
    travel_date: str | None = None,
) -> dict:
    """Resolves origin/destination stations and returns live trains + fares."""
    orig_candidates = resolve_station_candidates(origin, limit=2)
    dest_candidates = resolve_station_candidates(destination, limit=2)

    if not orig_candidates or not dest_candidates:
        return {
            "ok": False,
            "origin_station": orig_candidates[0] if orig_candidates else None,
            "destination_station": dest_candidates[0] if dest_candidates else None,
            "trains": [],
            "reason": "Could not resolve railway station code",
        }

    # Try primary pair first; if 0 trains, check alternate terminal (e.g. NDLS vs DLI, MMCT vs CSTM).
    best_res = None
    chosen_orig = orig_candidates[0]
    chosen_dest = dest_candidates[0]

    for o_cand in orig_candidates:
        for d_cand in dest_candidates:
            if o_cand["station_code"] == d_cand["station_code"]:
                continue
            res = fetch_trains_and_fares(
                o_cand["station_code"],
                d_cand["station_code"],
                adults=adults,
                travel_date=travel_date,
            )
            if best_res is None:
                best_res = res
            if res.get("ok") and res.get("trains"):
                return {
                    "ok": True,
                    "origin_station": o_cand,
                    "destination_station": d_cand,
                    "trains": res["trains"],
                    "dated_matched": res.get("dated_matched", True),
                }

    return {
        "ok": bool(best_res and best_res.get("ok")),
        "origin_station": chosen_orig,
        "destination_station": chosen_dest,
        "trains": [],
        "dated_matched": best_res.get("dated_matched", True) if best_res else True,
    }
