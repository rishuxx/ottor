import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

import requests

from mcp_servers.cache import ONE_DAY, ONE_HOUR, cached
from mcp_servers.geo import geocode
from mcp_servers.providers.osm import famous_first, overpass_search
from mcp_servers.settings import GOOGLE_MAPS_API_KEY, HTTP_TIMEOUT, MAPBOX_ACCESS_TOKEN, USER_AGENT

COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"
WIKIPEDIA_API_URL = "https://en.wikipedia.org/w/api.php"
GOOGLE_PLACES_TEXT_URL = "https://places.googleapis.com/v1/places:searchText"
IMAGE_HEADERS = {"User-Agent": USER_AGENT}
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}
EXCLUDED_IMAGE_TERMS = ("logo", "map", "icon", "flag", "coat of arms", "diagram", "plaque", "stamp", "locator")

# Famous places for popular destinations. Shown first so the highlights are
# always there, and used alone when OpenStreetMap is slow.
POPULAR_FILE = Path(__file__).resolve().parents[2] / "data" / "popular_places.json"
POPULAR_PLACES = json.loads(POPULAR_FILE.read_text(encoding="utf-8"))
MAX_POPULAR = 6


@cached("osm_places", 7 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def from_openstreetmap(city: str, limit: int) -> list[dict]:
    coords = geocode(city)
    if not coords:
        return []
    lat, lon = coords
    query = f"""
    [out:json][timeout:25];
    (
      nwr["tourism"~"attraction|museum|viewpoint"]["name"](around:15000,{lat},{lon});
      nwr["natural"="beach"]["name"](around:15000,{lat},{lon});
      nwr["historic"~"fort|monument|castle|palace"]["name"](around:15000,{lat},{lon});
    );
    out center 80;
    """
    places, seen = [], set()
    for element in famous_first(overpass_search(query, timeout=30)):
        tags = element.get("tags", {})
        name = tags.get("name:en") or tags.get("name")
        if not name or name in seen:
            continue
        seen.add(name)
        place_type = tags.get("tourism") or tags.get("historic") or tags.get("natural")
        center = element.get("center") or {}
        p_lat = element.get("lat") or center.get("lat")
        p_lon = element.get("lon") or center.get("lon")
        item = {"name": name, "type": place_type}
        if p_lat is not None and p_lon is not None:
            item["lat"] = float(p_lat)
            item["lon"] = float(p_lon)
        places.append(item)
        if len(places) >= limit:
            break
    return places


def find_attractions(city: str, limit: int = 10) -> dict:
    popular = [{"name": n, "type": "popular"} for n in POPULAR_PLACES.get(city.strip().lower(), [])[:MAX_POPULAR]]
    osm = from_openstreetmap(city, limit)

    places, seen = [], set()
    for place in popular + osm:
        if place["name"].lower() not in seen:
            seen.add(place["name"].lower())
            places.append(place)
    places = places[:limit]

    if not places:
        return {"city": city, "places": [], "note": "No places found right now. Try again later."}
    sources = [name for name, items in (("Popular places", popular), ("OpenStreetMap", osm)) if items]
    return {"city": city, "source": " + ".join(sources), "places": places}


def _query_commons_image(query: str) -> str | None:
    clean = " ".join((query or "").split()).strip()
    if not clean:
        return None
    try:
        response = requests.get(
            COMMONS_API_URL,
            params={
                "action": "query",
                "generator": "search",
                "gsrnamespace": 6,
                "gsrsearch": f"{clean} filetype:bitmap",
                "gsrlimit": 6,
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": 960,
                "format": "json",
            },
            headers=IMAGE_HEADERS,
            timeout=HTTP_TIMEOUT,
        )
        response.raise_for_status()
        pages = ((response.json().get("query") or {}).get("pages") or {}).values()
    except (requests.RequestException, ValueError):
        return None

    landscape, other = [], []
    for page in sorted(pages, key=lambda p: p.get("index", 999)):
        title = (page.get("title") or "").lower()
        if any(term in title for term in EXCLUDED_IMAGE_TERMS):
            continue
        info = (page.get("imageinfo") or [{}])[0]
        if info.get("mime") not in ALLOWED_IMAGE_MIMES:
            continue
        width, height = info.get("width", 0), info.get("height", 0)
        if width < 450 or height < 300:
            continue
        url = info.get("thumburl") or info.get("url")
        if not url:
            continue
        if width >= height:
            landscape.append(url)
        else:
            other.append(url)

    return landscape[0] if landscape else (other[0] if other else None)


@cached("google_photo_uri", 7 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def resolve_google_photo_url(photo_name: str, max_width: int = 800) -> str | None:
    """Resolve a Google Places API (New) photo resource name to a direct CDN photoUri."""
    if not GOOGLE_MAPS_API_KEY or not photo_name:
        return None
    try:
        resp = requests.get(
            f"https://places.googleapis.com/v1/{photo_name}/media",
            params={"maxWidthPx": max_width, "skipHttpRedirect": "true", "key": GOOGLE_MAPS_API_KEY},
            timeout=HTTP_TIMEOUT,
        )
        resp.raise_for_status()
        uri = (resp.json().get("photoUri") or "").strip()
        return uri or None
    except (requests.RequestException, ValueError):
        return None


def _query_wikipedia_image(query: str) -> str | None:
    """Fallback image lookup via English Wikipedia pageimages."""
    clean = (query or "").strip()
    if not clean:
        return None
    try:
        response = requests.get(
            WIKIPEDIA_API_URL,
            params={
                "action": "query",
                "format": "json",
                "generator": "search",
                "gsrsearch": clean,
                "gsrlimit": 3,
                "prop": "pageimages",
                "piprop": "thumbnail",
                "pithumbsize": 800,
            },
            headers=IMAGE_HEADERS,
            timeout=HTTP_TIMEOUT,
        )
        response.raise_for_status()
        pages = ((response.json().get("query") or {}).get("pages") or {}).values()
    except (requests.RequestException, ValueError):
        return None

    for page in sorted(pages, key=lambda p: p.get("index", 999)):
        thumb = page.get("thumbnail") or {}
        url = (thumb.get("source") or "").strip()
        if url and not any(term in url.lower() for term in EXCLUDED_IMAGE_TERMS):
            return url
    return None


def _google_place_lookup(
    name: str, city: str = "", city_lat: float | None = None, city_lon: float | None = None
) -> tuple[list[float] | None, str | None]:
    """Single Google Places API (New) searchText call returning ([lat, lon], photo_url)."""
    if not GOOGLE_MAPS_API_KEY:
        return None, None
    query = f"{name}, {city}, India" if city else f"{name}, India"
    try:
        body: dict = {"textQuery": query, "maxResultCount": 1}
        if city_lat is not None and city_lon is not None:
            body["locationBias"] = {
                "circle": {
                    "center": {"latitude": city_lat, "longitude": city_lon},
                    "radius": 30000.0,
                }
            }
        resp = requests.post(
            GOOGLE_PLACES_TEXT_URL,
            headers={
                "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
                "X-Goog-FieldMask": "places.location,places.photos",
                "Content-Type": "application/json",
            },
            json=body,
            timeout=HTTP_TIMEOUT,
        )
        resp.raise_for_status()
        places = resp.json().get("places") or []
        if not places:
            return None, None
        first = places[0]
        coords = None
        if first.get("location"):
            loc = first["location"]
            coords = [float(loc["latitude"]), float(loc["longitude"])]
        photo_url = None
        photos = first.get("photos") or []
        if photos and photos[0].get("name"):
            photo_url = resolve_google_photo_url(photos[0]["name"])
        return coords, photo_url
    except (requests.RequestException, ValueError, KeyError, IndexError):
        return None, None


@cached("place_image", 7 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def find_place_image(query: str, fallback_query: str = "", base_name: str = "") -> str | None:
    for candidate in (query, fallback_query, base_name):
        url = _query_commons_image(candidate)
        if url:
            return url
    for candidate in (fallback_query, base_name, query):
        url = _query_wikipedia_image(candidate)
        if url:
            return url
    return None


@cached("place_geo", 30 * ONE_DAY, empty_ttl_seconds=ONE_HOUR)
def find_place_coords(name: str, city: str = "", city_lat: float | None = None, city_lon: float | None = None) -> list[float] | None:
    """Resolve [lat, lon] for a specific attraction using Google Places, Mapbox, or Nominatim."""
    query = f"{name}, {city}, India" if city else f"{name}, India"
    coords, _ = _google_place_lookup(name, city, city_lat, city_lon)
    if coords:
        return coords

    if MAPBOX_ACCESS_TOKEN:
        try:
            params = {
                "access_token": MAPBOX_ACCESS_TOKEN,
                "country": "in",
                "limit": 1,
                "types": "poi,place,locality,neighborhood,address",
            }
            if city_lat is not None and city_lon is not None:
                params["proximity"] = f"{city_lon},{city_lat}"
            resp = requests.get(
                f"https://api.mapbox.com/geocoding/v5/mapbox.places/{quote(query)}.json",
                params=params,
                timeout=HTTP_TIMEOUT,
            )
            resp.raise_for_status()
            features = resp.json().get("features") or []
            if features:
                lon, lat = features[0]["center"]
                return [float(lat), float(lon)]
        except (requests.RequestException, ValueError, KeyError, IndexError):
            pass
    return geocode(f"{name}, {city}" if city else name)


def find_place_images(items: list[dict], city: str = "") -> dict:
    """Resolve Google Places / Wikimedia / Wikipedia photo URLs and coordinates in parallel."""
    if not items:
        return {"images": {}, "coords": {}}

    city_geo = geocode(city) if city else None
    city_lat, city_lon = (city_geo[0], city_geo[1]) if city_geo else (None, None)

    def _resolve(item: dict) -> tuple[str, str | None, dict | None]:
        name = (item.get("name") or "").strip()
        if not name:
            return "", None, None
        descriptive = (item.get("image_query") or "").strip()
        fallback = f"{name} {city}".strip() if city else name

        # Try Google Places API (New) first for both coordinates & photo
        g_coords, g_photo = _google_place_lookup(name, city, city_lat, city_lon)
        url = g_photo or find_place_image(descriptive or fallback, fallback, name)

        if item.get("lat") is not None and item.get("lon") is not None:
            coord = {"lat": float(item["lat"]), "lon": float(item["lon"])}
        elif g_coords:
            coord = {"lat": g_coords[0], "lon": g_coords[1]}
        else:
            pt = find_place_coords(name, city, city_lat, city_lon)
            coord = {"lat": pt[0], "lon": pt[1]} if pt else None
        return name, url, coord

    images, coords = {}, {}
    with ThreadPoolExecutor(max_workers=min(8, len(items))) as pool:
        for name, url, coord in pool.map(_resolve, items):
            if name:
                images[name] = url
                if coord:
                    coords[name] = coord

    res = {"images": images, "coords": coords}
    if city_lat is not None and city_lon is not None:
        res["city_coords"] = {"lat": city_lat, "lon": city_lon}
    return res
