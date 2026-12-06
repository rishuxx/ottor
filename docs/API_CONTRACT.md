# 🦦 OTTER API Contract & Specifications

This document defines the REST API contract for the **OTTER** backend service (`FastAPI`), running by default on `http://127.0.0.1:8000`.

---

## 1. General Conventions

- **Base URL**: `http://127.0.0.1:8000` (or `http://localhost:8000`)
- **Protocol**: HTTP/1.1 REST with JSON payloads.
- **CORS**: Enabled (`Access-Control-Allow-Origin: *`, all methods and headers allowed).
- **Rate Limiting**: 60 requests per minute per IP address. Exceeding returns `HTTP 429 Too Many Requests`.
- **Request Tracing**:
  - Optional Request Header: `X-Request-ID: <string>`
  - Response Header: `X-Request-ID: <string>` (echoed or newly generated 12-char hex UUID).

---

## 2. Enums and Domain Literals

### `Mode`
Determines which agent pipeline is executed:
| Value | Description | Required Query Fields |
|---|---|---|
| `full_trip` | Complete trip plan (Transport, Hotel, Weather, Sights, Budget, Day-by-day Itinerary) | `origin`, `destination`, `days` |
| `transport` | Compares train, bus, cab, self-drive, and flight options | `origin`, `destination` |
| `hotels` | Finds lodging matching travel style and calculates total room cost | `destination` |
| `weather` | Live 5-to-16-day forecast from Open-Meteo | `destination` |
| `activities` | Curated tourist sights and attractions from OSM & local DB | `destination` |
| `budget` | Deterministic cost estimator balancing transport, stay, food & activities | `destination`, `days`, `origin` *(see Bug Note)* |

### `travel_style`
| Value | Description | Estimated Hotel Price / Night | Daily Food / Person |
|---|---|---|---|
| `budget` | Hostels, guest houses, sleeper trains, public transport | ~ ₹1,500 – ₹2,500 | ₹600 |
| `mid` *(default)* | 3-star hotels, 3AC trains, AC buses, cabs | ~ ₹3,500 – ₹6,000 | ₹1,200 |
| `luxury` | 4/5-star resorts, flights, premium cabs | ~ ₹8,000 – ₹15,000+ | ₹2,500 |

### Transport Options (`transport.options[].name`)
Exact names used in transport comparison and replanning:
- `"Train (Sleeper)"` (`mode: "train"`)
- `"Train (3AC)"` (`mode: "train"`)
- `"Flight"` (`mode: "flight"`)
- `"Cab"` (`mode: "cab"`)
- `"Government bus"` (`mode: "bus"`)
- `"Private AC sleeper bus"` (`mode: "bus"`)
- `"Self-drive"` (`mode: "self_drive"`)

---

## 3. Endpoints

### 3.1. `GET /health`
Performs a health check and inspects checkpointer storage.

- **Request**: No body or query parameters.
- **Response** (`application/json`):
```json
{
  "status": "ok",
  "redis": false,
  "plan_storage": "Sqlite",
  "model": "openai/gpt-oss-20b"
}
```
| Field | Type | Description |
|---|---|---|
| `status` | `string` | `"ok"` if service is healthy |
| `redis` | `boolean` | `true` if connected to Redis; `false` if using in-memory/SQLite |
| `plan_storage` | `string` | `"Redis"` or `"Sqlite"` |
| `model` | `string` | Active Groq model name (`"openai/gpt-oss-20b"`) |

---

### 3.2. `GET /stats`
Returns live observability numbers, agent latencies, and cache statistics.

- **Request**: No body.
- **Response** (`application/json`):
```json
{
  "uptime_seconds": 1262,
  "requests": 18,
  "errors": 5,
  "llm_fallbacks": 2,
  "plans": {
    "full_trip": { "ok": 1, "replan": 1, "clarification": 1, "error": 2 },
    "transport": { "ok": 1 },
    "hotels": { "ok": 1 },
    "weather": { "ok": 1 },
    "activities": { "ok": 1 },
    "budget": { "ok": 1, "error": 3 }
  },
  "endpoints": {
    "/health": { "count": 5, "avg_ms": 409, "p95_ms": 2042, "max_ms": 2042 },
    "/plan": { "count": 12, "avg_ms": 38564, "p95_ms": 113898, "max_ms": 113898 },
    "/replan": { "count": 1, "avg_ms": 6307, "p95_ms": 6307, "max_ms": 6307 }
  },
  "agents": {
    "parser": { "count": 12, "avg_ms": 1562, "p95_ms": 7015, "max_ms": 7015 },
    "weather": { "count": 4, "avg_ms": 8788, "p95_ms": 14387, "max_ms": 14387 },
    "transport": { "count": 8, "avg_ms": 6845, "p95_ms": 15780, "max_ms": 15780 },
    "hotels": { "count": 10, "avg_ms": 13791, "p95_ms": 31609, "max_ms": 31609 },
    "activities": { "count": 4, "avg_ms": 80409, "p95_ms": 98137, "max_ms": 98137 },
    "budget": { "count": 6, "avg_ms": 0, "p95_ms": 0, "max_ms": 0 },
    "itinerary": { "count": 3, "avg_ms": 10590, "p95_ms": 15023, "max_ms": 15023 }
  },
  "cache": {
    "hits": 0,
    "misses": 0,
    "hit_ratio": null
  },
  "model": "openai/gpt-oss-20b"
}
```

---

### 3.3. `POST /parse`
Extracts structured trip parameters from natural language or Hinglish text without executing agents.

- **Request Body**:
```json
{
  "mode": "full_trip",
  "query": "pune se goa 5 din 2 log 60k budget, beaches"
}
```
| Field | Type | Required | Description |
|---|---|---|---|
| `mode` | `Mode` | Yes | Target mode |
| `query` | `string` | Yes | Plain text / Hinglish input string |

- **Response Body**:
```json
{
  "mode": "full_trip",
  "trip": {
    "origin": "Pune",
    "destination": "Goa",
    "start_date": null,
    "days": 5,
    "travelers": 2,
    "budget_inr": 60000,
    "travel_style": "mid",
    "interests": ["beaches"]
  },
  "missing_fields": [],
  "needs_clarification": false,
  "question": null
}
```

---

### 3.4. `POST /plan`
Executes the full LangGraph agent workflow for the requested mode.

- **Request Body**:
```json
{
  "mode": "full_trip",
  "query": "pune se goa 5 din 2 log 60k budget, beaches"
}
```

- **Response Body (Full Trip Example)**:
```json
{
  "mode": "full_trip",
  "thread_id": "ba9466fc-7165-4266-b3e6-ba78bf5ff5c2",
  "needs_clarification": false,
  "question": null,
  "trip": {
    "origin": "Pune",
    "destination": "Goa",
    "start_date": null,
    "days": 5,
    "travelers": 2,
    "budget_inr": 60000,
    "travel_style": "mid",
    "interests": ["beaches"]
  },
  "transport": {
    "origin": "Pune",
    "destination": "Goa",
    "distance_km": 473,
    "travelers": 2,
    "price_basis": "One way, total for all travelers, estimated",
    "options": [
      {
        "mode": "train",
        "name": "Train (3AC)",
        "duration_hours": 10.5,
        "price_min": 1150,
        "price_max": 1500,
        "note": "Comfortable, good value"
      }
    ]
  },
  "recommended_transport": {
    "option_name": "Train (3AC)",
    "reason": "It offers a comfortable 10.5‑hour journey at a mid‑range price."
  },
  "selected_transport": null,
  "hotels": {
    "city": "Goa",
    "nights": 4,
    "style": "mid",
    "source": "Names from OpenStreetMap, prices estimated",
    "hotels": [
      {
        "name": "Menino Regency",
        "category": "mid",
        "price_per_room_night": 5300,
        "rooms": 1,
        "total_price": 21200
      }
    ]
  },
  "chosen_hotel": {
    "name": "Menino Regency",
    "category": "mid",
    "price_per_room_night": 5300,
    "rooms": 1,
    "total_price": 21200
  },
  "weather": {
    "city": "Goa",
    "source": "Weather data by Open-Meteo.com",
    "forecast": [
      {
        "date": "2026-10-05",
        "condition": "Light drizzle",
        "max_temp_c": 30.9,
        "min_temp_c": 27.1,
        "rain_chance_pct": 100
      }
    ]
  },
  "activities": {
    "city": "Goa",
    "source": "Popular places",
    "places": [
      { "name": "Calangute Beach", "type": "popular" },
      { "name": "Fort Aguada", "type": "popular" }
    ]
  },
  "budget": {
    "transport": 2650,
    "transport_option": "Train (3AC)",
    "hotel": 21200,
    "food": 12000,
    "activities": 10000,
    "total": 45850,
    "limit": 60000,
    "over_budget": false,
    "difference": 14150,
    "retrying": false,
    "tips": []
  },
  "itinerary": [
    {
      "day": 1,
      "title": "Arrival & Fort Aguada",
      "plan": "Morning: Arrive in Goa and check into Menino Regency. Afternoon: Explore Fort Aguada. Evening: Dinner at hotel."
    }
  ],
  "errors": [],
  "warnings": []
}
```

- **Clarification Case (`needs_clarification: true`)**:
When mandatory fields for the mode are missing (e.g. `query: "goa trip"` in `full_trip` mode):
```json
{
  "mode": "full_trip",
  "thread_id": "97e6be95-3644-4cb0-a5fe-a1e6498be5b3",
  "trip": {
    "origin": null,
    "destination": "Goa",
    "start_date": null,
    "days": null,
    "travelers": 1,
    "budget_inr": null,
    "travel_style": "mid",
    "interests": []
  },
  "needs_clarification": true,
  "question": "Where are you starting from? How many days is the trip?",
  "transport": null,
  "recommended_transport": null,
  "selected_transport": null,
  "hotels": null,
  "chosen_hotel": null,
  "weather": null,
  "activities": null,
  "budget": null,
  "itinerary": null,
  "errors": [],
  "warnings": []
}
```

---

### 3.5. `POST /replan`
Updates the selected transport mode in the saved checkpoint state, reruns only the budget and itinerary agents, and returns the updated plan in ~2-6 seconds.

- **Request Body**:
```json
{
  "thread_id": "ba9466fc-7165-4266-b3e6-ba78bf5ff5c2",
  "selected_transport": "Flight"
}
```
| Field | Type | Required | Description |
|---|---|---|---|
| `thread_id` | `string` (UUID) | Yes | The `thread_id` returned by `POST /plan` |
| `selected_transport` | `string` | Yes | Must match an option name from `transport.options[].name` |

- **Response Body**: Same structure as `POST /plan` response, with updated `selected_transport`, `budget`, and `itinerary`.

---

## 4. Response Field Directory

| Field Name | Type | Nullable | Description |
|---|---|---|---|
| `mode` | `string` | No | Planning mode used |
| `thread_id` | `string` | No | Unique session UUID stored in Checkpointer (SQLite/Redis) |
| `needs_clarification` | `boolean` | No | `true` if query was incomplete or outside India |
| `question` | `string` | Yes | Clarification prompt for missing fields |
| `trip` | `object` | No | Parsed trip metadata (`origin`, `destination`, `days`, `travelers`, `budget_inr`, `travel_style`, `interests`) |
| `transport` | `object` | Yes | List of compared transport options with price ranges |
| `recommended_transport`| `object` | Yes | `{ option_name, reason }` chosen by LLM |
| `selected_transport` | `string` | Yes | Explicit user selection (or `null` if default recommendation used) |
| `hotels` | `object` | Yes | List of candidate hotels found in city |
| `chosen_hotel` | `object` | Yes | Selected lodging `{ name, category, price_per_room_night, rooms, total_price }` |
| `weather` | `object` | Yes | Daily forecasts `{ date, condition, max_temp_c, min_temp_c, rain_chance_pct }` |
| `activities` | `object` | Yes | Points of interest `{ places: [{ name, type }] }` |
| `budget` | `object` | Yes | Breakdown `{ transport, hotel, food, activities, total, limit, over_budget, difference, tips }` |
| `itinerary` | `array[object]`| Yes | Array of daily objects: `[{ day, title, plan }]` |
| `errors` | `array[string]`| No | List of non-fatal agent errors encountered during run |
| `warnings` | `array[string]`| No | Post-execution guardrail check warnings |

---

## 5. Flagged Inconsistencies, Bugs, and Observations

*(Identified during live endpoint evaluation — behavior unchanged per instruction)*

### 🐛 Bug 1: `mode: "budget"` crashes with HTTP 502 when `origin` is omitted
- **Root Cause**: In `backend/agents/query_parser.py`, `REQUIRED_FIELDS["budget"] = ["destination", "days"]` does **not** include `"origin"`.
- However, `supervisor.py` routes `budget` mode to `["transport", "hotels"]`.
- `transport_agent` requires `origin` to calculate road/flight distance. When `origin` is `None`, `mcp_servers/geo.py` attempts `None.strip().lower()`, causing an unhandled `AttributeError` in the FastMCP stdio process. FastMCP returns an empty string, causing `json.loads` to crash with `JSONDecodeError: Expecting value: line 1 column 1 (char 0)` -> HTTP 502.
- **Fix Recommendation**: Either add `"origin"` to `REQUIRED_FIELDS["budget"]`, or make `transport_agent` skip transport calculations when `origin` is `None`.

### 🐛 Bug 2: Intermittent `json_validate_failed` from Groq triggers 502 due to offline Ollama fallback
- **Root Cause**: `openai/gpt-oss-20b` on Groq occasionally fails strict JSON schema validation when generating large day-by-day itineraries (`code: 'json_validate_failed', failed_generation: ''`).
- In `backend/llm/provider.py`, LangChain's `.with_retry(stop_after_attempt=3)` only intercepts transient server/network errors; Groq's 400 Bad Request bypasses retry and immediately triggers the fallback to Ollama (`ChatOllama(base_url="http://localhost:11434")`).
- Because Ollama is not running on localhost, it throws an unhandled connection error, terminating the request with a `502 Bad Gateway`.
- **Fix Recommendation**: Add `except` handling or custom retry logic around Groq schema validation errors, or provide a fallback mock schema response when Ollama is offline.

### ⚠️ Inconsistency 1: Budget Ceiling Naming (`budget_inr` vs `limit` vs `budget`)
- In `trip`, the user's budget is named `budget_inr`.
- In `budget` calculation output, the user's budget ceiling is named `limit` (e.g. `"limit": 60000`), while the field wrapper itself is called `budget`.
- Frontend developers should bind to `response.budget.limit` (and not `response.budget.budget`).

### ⚠️ Inconsistency 2: `days` vs `nights`
- `trip.days` defines the total duration (e.g. `5`).
- The hotel agent computes `nights = days - 1` (e.g. `4` nights for a 5-day trip).
- For a 1-day trip, `nights` defaults to `1`.

### ⚠️ Inconsistency 3: Fixed Envelope with Nulls
- Unused fields in single-topic modes (e.g. `mode="weather"`) return `null` instead of being omitted. Frontend consumers should use optional chaining (e.g. `response?.weather?.forecast`).

### 💡 Missing Feature: Coordinates not surfaced in top-level JSON
- `geo.py` calculates `[lat, lon]` for cities, but these coordinates are not exposed in the API response payload. Exposing them would allow frontend clients to render Leaflet or Mapbox map views directly.
