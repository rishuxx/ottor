import math
import zlib

import requests

from mcp_servers.cache import ONE_DAY, ONE_HOUR, cached
from mcp_servers.geo import geocode
from mcp_servers.pricing.rates import HOTEL_PER_NIGHT, PREMIUM_CITIES, PREMIUM_MULTIPLIER
from mcp_servers.providers.osm import overpass_search
from mcp_servers.providers.places import find_place_images, resolve_google_photo_url
from mcp_servers.settings import GOOGLE_MAPS_API_KEY, HTTP_TIMEOUT

GOOGLE_PLACES_TEXT_URL = "https://places.googleapis.com/v1/places:searchText"
STYLE_QUERY_PREFIX = {
    "budget": "budget hotels and hostels in",
    "mid": "best mid-range hotels in",
    "luxury": "luxury 5 star resorts and hotels in",
}

SAMPLE_NAMES = {
    "budget": ["Budget Inn", "Guest House", "Backpackers Hostel"],
    "mid": ["Residency", "Comfort Stay", "Grand Hotel"],
    "luxury": ["Palace Resort", "Royal Retreat", "Grand Luxury Hotel"],
}

# Verified high-res hotel/resort fallback photos when neither Google Places Photos nor Wikimedia has a hotel photo
FALLBACK_HOTEL_IMAGES = {
    "budget": [
        "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=75",
    ],
    "mid": [
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=800&q=75",
    ],
    "luxury": [
        "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=800&q=75",
        "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=800&q=75",
    ],
}


def _fallback_hotel_image(hotel_name: str, style: str) -> str:
    pool = FALLBACK_HOTEL_IMAGES.get(style) or FALLBACK_HOTEL_IMAGES["mid"]
    idx = zlib.crc32(hotel_name.lower().encode()) % len(pool)
    return pool[idx]


def hotel_category(tags: dict) -> str:
    """Guess budget / mid / luxury from OpenStreetMap tags."""
    stars = tags.get("stars", "")
    if stars[:1].isdigit():
        number = int(stars[0])
        if number >= 5:
            return "luxury"
        if number >= 3:
            return "mid"
        return "budget"
    if tags.get("tourism") in ("hostel", "guest_house"):
        return "budget"
    if "wikidata" in tags:
        return "luxury"     # famous hotels are usually high-end
    return "mid"


def estimate_price(hotel_name: str, city: str, style: str) -> int:
    """Same hotel always gets the same price (stable demo)."""
    low, high = HOTEL_PER_NIGHT[style]
    if city.strip().lower() in PREMIUM_CITIES:
        low, high = low * PREMIUM_MULTIPLIER, high * PREMIUM_MULTIPLIER
    position = zlib.crc32(hotel_name.encode()) % 100 / 100
    return int(round((low + (high - low) * position) / 100) * 100)


@cached("osm_hotels", 7 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def get_osm_hotels(city: str) -> list[dict]:
    coords = geocode(city)
    if not coords:
        return []
    lat, lon = coords
    query = f"""
    [out:json][timeout:25];
    nwr["tourism"~"hotel|guest_house|hostel"]["name"](around:8000,{lat},{lon});
    out center 80;
    """
    hotels, seen = [], set()
    for element in overpass_search(query, timeout=30):
        tags = element.get("tags", {})
        name = tags.get("name:en") or tags.get("name")
        if name and name not in seen:
            seen.add(name)
            center = element.get("center") or {}
            h_lat = element.get("lat") or center.get("lat")
            h_lon = element.get("lon") or center.get("lon")
            item = {"name": name, "category": hotel_category(tags)}
            if h_lat is not None and h_lon is not None:
                item["lat"] = float(h_lat)
                item["lon"] = float(h_lon)
            hotels.append(item)
    return hotels


@cached("google_hotels_v2", 7 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def get_google_hotels(city: str, style: str = "mid") -> list[dict]:
    """Fetch real hotels with exact coordinates, ratings, and photos via Google Places API (New)."""
    if not GOOGLE_MAPS_API_KEY:
        return []
    prefix = STYLE_QUERY_PREFIX.get(style, STYLE_QUERY_PREFIX["mid"])
    try:
        response = requests.post(
            GOOGLE_PLACES_TEXT_URL,
            headers={
                "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
                "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.photos",
                "Content-Type": "application/json",
            },
            json={"textQuery": f"{prefix} {city}, India", "maxResultCount": 8},
            timeout=HTTP_TIMEOUT,
        )
        response.raise_for_status()
        places = response.json().get("places") or []
    except (requests.RequestException, ValueError):
        return []

    hotels, seen = [], set()
    for p in places:
        name = ((p.get("displayName") or {}).get("text") or "").strip()
        loc = p.get("location") or {}
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        entry = {"name": name, "category": style}
        if loc.get("latitude") is not None and loc.get("longitude") is not None:
            entry["lat"] = float(loc["latitude"])
            entry["lon"] = float(loc["longitude"])
        if p.get("formattedAddress"):
            entry["address"] = p["formattedAddress"]
        if p.get("rating") is not None:
            entry["rating"] = float(p["rating"])
        if p.get("userRatingCount") is not None:
            entry["reviews_count"] = int(p["userRatingCount"])
        photos = p.get("photos") or []
        if photos and photos[0].get("name"):
            photo_url = resolve_google_photo_url(photos[0]["name"])
            if photo_url:
                entry["image_url"] = photo_url
        hotels.append(entry)
    return hotels


def find_hotels(city: str, nights: int = 1, travelers: int = 1, style: str = "mid", limit: int = 5) -> dict:
    style = style if style in HOTEL_PER_NIGHT else "mid"
    google_hotels = get_google_hotels(city, style)
    if google_hotels:
        matching = google_hotels[:limit]
        source = "Google Places, prices estimated"
    else:
        matching = [h for h in get_osm_hotels(city) if h["category"] == style][:limit]
        source = "Names from OpenStreetMap, prices estimated"

        if len(matching) < 3:
            samples = [{"name": f"{city} {name}", "category": style} for name in SAMPLE_NAMES[style]]
            matching += samples[: 3 - len(matching)]
            source = "OpenStreetMap + sample hotels, prices estimated"

    rooms = math.ceil(travelers / 2)
    hotels = []
    for hotel in matching:
        per_night = estimate_price(hotel["name"], city, style)
        entry = {
            "name": hotel["name"],
            "category": style,
            "price_per_room_night": per_night,
            "rooms": rooms,
            "total_price": per_night * rooms * nights,
        }
        for key in ("lat", "lon", "address", "rating", "reviews_count", "image_url"):
            if key in hotel:
                entry[key] = hotel[key]
        hotels.append(entry)

    # Fetch fallback photos/coords for any hotels still missing image_url or coordinates
    missing = [h for h in hotels if not h.get("image_url") or "lat" not in h or "lon" not in h]
    if missing:
        try:
            img_res = find_place_images(
                [
                    {
                        "name": h["name"],
                        "image_query": f"{h['name']} {city} hotel",
                        **({"lat": h["lat"], "lon": h["lon"]} if "lat" in h and "lon" in h else {}),
                    }
                    for h in missing
                ],
                city=city,
            )
            imgs = img_res.get("images") or {}
            coords = img_res.get("coords") or {}
            city_token = city.strip().lower().split()[0] if city.strip() else ""
            for h in missing:
                url = imgs.get(h["name"])
                if not h.get("image_url") and url:
                    is_google_photo = "googleusercontent.com" in url.lower()
                    if is_google_photo or not city_token or city_token in url.lower():
                        h["image_url"] = url
                if ("lat" not in h or "lon" not in h) and coords.get(h["name"]):
                    h["lat"] = coords[h["name"]]["lat"]
                    h["lon"] = coords[h["name"]]["lon"]
        except Exception:
            pass

    for h in hotels:
        if not h.get("image_url"):
            h["image_url"] = _fallback_hotel_image(h["name"], style)

    hotels.sort(key=lambda h: h["price_per_room_night"])
    city_coords = geocode(city)
    res = {"city": city, "nights": nights, "style": style, "source": source, "hotels": hotels}
    if city_coords:
        res["city_coords"] = {"lat": city_coords[0], "lon": city_coords[1]}
    return res
