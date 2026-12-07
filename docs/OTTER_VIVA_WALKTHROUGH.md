# OTTER — Complete End-to-End Flow & Viva Presentation Guide

> **Example Query Traced End-to-End:**  
> `"mujhy delhi se shimla jana hai 15K budget hai 5 dino ke liye 2 log"`

---

## PHASE 1: Project Startup (Backend & Frontend Boot Sequence)

### 1.1 Starting the Backend (Terminal 1)
```powershell
.venv\Scripts\activate
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
- **File:** `backend/main.py`
- **ASGI Server (`Uvicorn`)** boots the FastAPI application `app` on port `8000`.
- **`lifespan()` startup hook** runs once at boot:
  ```python
  @asynccontextmanager
  async def lifespan(app: FastAPI):
      await get_graph()       # Compiles LangGraph + initializes SQLite/Redis checkpointer
      log_event("server started")
      yield
      await close_graph()
  ```
- **CORS Middleware** allows the React frontend (`http://localhost:5173`) to call the FastAPI backend (`http://127.0.0.1:8000`).
- **Observability Middleware (`observe_requests`)** assigns every request a unique `X-Request-ID` and records latency/status into **Prometheus** (`/metrics`) and structured JSON logs.
- Interactive Swagger API documentation is automatically exposed at `http://127.0.0.1:8000/docs`.

### 1.2 Starting the Frontend (Terminal 2)
```powershell
cd frontend
npm run dev
```
- **Vite Dev Server** serves the React 19 + TypeScript + Tailwind CSS v4 frontend with Hot Module Replacement (HMR) at `http://localhost:5173`.
- **Entry Point (`frontend/src/App.tsx`)** wraps the application in three providers:
  - `BrowserRouter` — client-side routing
  - `AuthProvider` (`frontend/src/context/AuthContext.tsx`) — manages Supabase user session
  - `TripProvider` (`frontend/src/context/TripContext.tsx`) — manages global trip state, query, mode, loading, and API requests

---

## PHASE 2: App Open → Splash Screen → Sign Up / Sign In (Authentication Flow)

- **Splash Screen (`frontend/src/App.tsx`)**:
  - Displays `SplashScreen` once per browser session (`sessionStorage`).
  - If Supabase Auth is configured and the visitor is signed out, redirects them to `/login` (`frontend/src/pages/AuthPage.tsx`).
- **Supabase Sign Up / Sign In**:
  - Frontend uses the Supabase Auth SDK (`frontend/src/lib/supabase.ts`) for email/password authentication and OTP verification.
  - On successful sign-in, Supabase issues a **JWT Access Token** stored in the browser session.
- **Authenticated API Requests (`frontend/src/api.ts`)**:
  ```ts
  async function getAuthHeaders(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }
  ```
- **Backend JWT Verification (`backend/auth/supabase_auth.py`)**:
  - Verifies the Bearer token using **Asymmetric JWKS** (`/.well-known/jwks.json` via `PyJWKClient`), with fallback to HS256 secret or Supabase `/auth/v1/user`.
  - Injects the verified user (`{"id", "email", "role"}`) into protected FastAPI routes (`/auth/me`, `/plan`, `/packing`) via `Depends(get_current_user)`.

---

## PHASE 3: Home Screen → User Input → Backend Entry & Guardrails

- After sign-in, the user lands on **HomePage** (`frontend/src/pages/HomePage.tsx`):
  - Floating **Navbar** (`frontend/src/components/Navbar.tsx`) provides mode tabs (`Full Trip`, `Transport`, `Hotels`, `Weather`, `Attractions`, `Budget`, `Packing`, `Monitoring`).
  - **Hero Search Panel** (`frontend/src/components/Hero.tsx`) accepts plain English or Hinglish queries.
- Clicking **Plan Trip** sends `POST http://127.0.0.1:8000/plan`:
  ```json
  {
    "mode": "full_trip",
    "query": "mujhy delhi se shimla jana hai 15K budget hai 5 dino ke liye 2 log"
  }
  ```
- While waiting, the UI displays animated progress stages via `frontend/src/components/LoadingStepper.tsx`.
- **Backend Entry Gate (`backend/api/routes.py`)**:
  1. **Rate Limiter (`backend/cache/rate_limiter.py`)** — blocks abusive bursts with `429 Too Many Requests`.
  2. **Input Guardrails (`backend/guardrails/input_checks.py`)** — rejects empty, oversized, or prompt-injection inputs with `400 Bad Request`.
  3. Generates a unique `thread_id = str(uuid.uuid4())` and invokes the compiled LangGraph workflow:
     ```python
     state = await graph.ainvoke(
         {"mode": request.mode, "query": query, "retries": 0, "errors": []},
         run_config(thread_id, request.mode, request_id_var.get()),
     )
     ```

---

## PHASE 4: NLP & LLM Structured Query Parsing (Sentence → JSON)

**Agent #1 (`parser_agent`)** performs **Code-Mixed (Hinglish) Natural Language Understanding**, **Named Entity Recognition (NER)**, **Slot Filling**, and **Entity Normalization**.

### 4.1 Strict Pydantic Output Template (`backend/models/trip_query.py`)
```python
class TripQuery(BaseModel):
    origin: Optional[str] = Field(description="Starting city, e.g. Pune. null if not mentioned")
    destination: Optional[str] = Field(description="Destination city, e.g. Goa. null if not mentioned")
    start_date: Optional[str] = Field(description="Start date as YYYY-MM-DD. null if not mentioned")
    days: Optional[int] = Field(description="Number of days or nights. null if not mentioned")
    travelers: int = Field(description="Number of people. 1 if not mentioned")
    budget_inr: Optional[int] = Field(description="Total budget in rupees. null if not mentioned")
    travel_style: Literal["budget", "mid", "luxury"] = Field(description="mid if not mentioned")
    interests: list[str] = Field(description="e.g. beaches, food. Empty list if none")
```

### 4.2 Few-Shot Hinglish System Prompt (`backend/prompts/parser_prompt.py`)
- Defines explicit linguistic & normalization rules:
  - Hinglish mapping: `se = from`, `din / dino = days`, `log = people`, `rupe = rupees`, `do = 2`
  - Numerical normalization: `15K -> 15000`, `1.5 lakh -> 150000`
  - Typo normalization: `banglore -> Bengaluru`, `varanaci -> Varanasi`
  - Semantic disambiguation: `"15K budget"` maps to `budget_inr=15000` (not `travel_style="budget"`)
- Includes 5 English & Hinglish **few-shot examples** to stabilize extraction.

### 4.3 Constrained Structured Decoding (`backend/agents/query_parser.py`)
```python
chain = parser_prompt | get_structured_llm(TripQuery)
trip = chain.invoke({"query": query, "today": date.today().isoformat()})
```
- `backend/llm/provider.py` wraps LLM calls with automatic **multi-model fallback** (OpenAI / Gemini / Groq) for high availability.

### 4.4 Extraction Breakdown for Our Example Query

| Raw Hinglish Phrase | NLP Operation | Extracted JSON Field |
|---|---|---|
| `"delhi se"` | NER + Code-Mixed Slot Filling | `origin: "Delhi"` |
| `"shimla jana hai"` | NER + Role Resolution | `destination: "Shimla"` |
| `"15K budget hai"` | Numerical Normalization | `budget_inr: 15000` |
| `"5 dino ke liye"` | Temporal/Duration Extraction | `days: 5` |
| `"2 log"` | Cardinality Extraction | `travelers: 2` |
| *(omitted)* | Default Imputation | `travel_style: "mid"`, `interests: []`, `start_date: null` |

### 4.5 Post-Parse Guardrails & Clarification Loop (`backend/agents/query_parser.py`)
1. `is_indian_place()` (`backend/guardrails/india_check.py`) verifies domestic Indian geography.
2. `check_trip_limits()` validates reasonable trip duration and traveler count.
3. `find_missing(trip, mode)` checks required slots (`origin`, `destination`, `days`); if missing, sets `needs_clarification=True` so the frontend displays `ClarifyCard.tsx`.

---

## PHASE 5: Shared Blackboard State & Supervisor Routing (`LangGraph`)

### 5.1 Shared State Communication (`backend/graph/state.py`)
All 7 specialist agents communicate via a **Shared Blackboard State (`TripState`)** rather than direct agent-to-agent calls:
```python
class TripState(TypedDict, total=False):
    mode: str
    query: str
    selected_transport: Optional[str]
    trip: dict                              # Written by Parser Agent
    needs_clarification: bool
    question: Optional[str]
    transport: dict                         # Written by Transport Agent
    recommended_transport: dict
    hotels: dict                            # Written by Hotel Agent
    chosen_hotel: dict
    weather: dict                           # Written by Weather Agent
    activities: dict                        # Written by Activities Agent
    budget: dict                            # Written by Budget Agent
    itinerary: list                         # Written by Itinerary Agent
    retries: int                            # Over-budget retry counter
    errors: Annotated[list, operator.add]   # Thread-safe reducer for parallel agents
```

### 5.2 Deterministic Supervisor Routing (`backend/graph/supervisor.py` & `backend/graph/builder.py`)
```python
PLAN = {
    "full_trip": ["transport", "hotels", "weather", "activities"],
    "budget": ["transport", "hotels"],
    "transport": ["transport"],
    "hotels": ["hotels"],
    "weather": ["weather"],
    "activities": ["activities"],
}
```
```python
builder.add_edge(START, "parser")
builder.add_conditional_edges("parser", route_after_parser, AGENTS + [END])
for agent in AGENTS:
    builder.add_conditional_edges(agent, route_after_agent, ["budget", END])
builder.add_conditional_edges("budget", route_after_budget, ["hotels", "itinerary", END])
builder.add_edge("itinerary", END)
```

---

## PHASE 6: Parallel Multi-Agent Execution + MCP (Model Context Protocol)

To eliminate LLM hallucinations on real-world data (distances, fares, hotel ratings, weather), agents call **3 decoupled FastMCP tool servers** over `stdio` through `backend/tools/mcp_client.py` (`MultiServerMCPClient`):

| # | Agent | File | MCP Server & Data Sources | Output Key |
|---|---|---|---|---|
| 1 | **Parser Agent** | `backend/agents/query_parser.py` | Structured LLM + `india_check.py` | `trip`, `needs_clarification` |
| 2 | **Transport Agent** | `backend/agents/transport.py` | `mcp_servers/transport_server.py` → OSRM/Haversine distance, IRCTC stations, trains/bus/cab/flight fares + LLM recommendation | `transport`, `recommended_transport` |
| 3 | **Hotel Agent** | `backend/agents/hotel.py` | `mcp_servers/places_server.py` → Google Places API (New) / OSM Overpass + multi-tier photo fallback (Google Photos → Wikimedia → Wikipedia → curated tier photos) | `hotels`, `chosen_hotel` |
| 4 | **Weather Agent** | `backend/agents/weather.py` | `mcp_servers/weather_server.py` → Open-Meteo daily forecast API | `weather` |
| 5 | **Activities Agent** | `backend/agents/activities.py` | `mcp_servers/places_server.py` → Google Places / OSM / `popular_places.json` + Wikimedia/Wikipedia photos + LLM tips | `activities` |
| 6 | **Budget Agent** | `backend/agents/budget.py` | Deterministic Python arithmetic (zero LLM math hallucination) | `budget` |
| 7 | **Itinerary Agent** | `backend/agents/itinerary.py` | Structured LLM synthesis combining transport, hotel, attractions, and weather | `itinerary` |

- **Caching (`mcp_servers/cache.py`)**: Caches geocoding, distance, hotels, places, and weather responses in Redis (with automatic graceful bypass when Redis is offline).

---

## PHASE 7: Budget Agent & Self-Correcting Over-Budget Loop

- Once the parallel fan-out agents complete, `route_after_agent` transitions to `budget_agent` (`backend/agents/budget.py`).
- Computes total INR cost: `Round-Trip Transport + Hotel (rooms × nights) + Estimated Food + Local Activities`.
- **Self-Correcting Agentic Loop (`backend/graph/supervisor.py`)**:
  ```python
  def route_after_budget(state: dict):
      if state["budget"]["retrying"]:
          return "hotels"             # Over budget: loop back to find a cheaper hotel
      if state["mode"] == "full_trip":
          return "itinerary"
      return END
  ```
  - If the initial mid-range hotel exceeds the user's `₹15,000` budget, the graph automatically loops back to `hotels` at a cheaper tier and recalculates the budget!

---

## PHASE 8: Itinerary Synthesis, Checkpointing & Output Guardrails

- **Itinerary Agent (`backend/agents/itinerary.py`)** merges transport arrival/departure, chosen hotel, top attractions, and daily weather forecasts into a structured Day 1–Day 5 schedule.
- **Checkpointing (`backend/graph/checkpointer.py`)** persists the full `TripState` under `thread_id` in **SQLite (`AsyncSqliteSaver`)** (or Redis).
- **Output Guardrails (`backend/guardrails/output_checks.py`)** attach sanity warnings before FastAPI returns the structured JSON response.

---

## PHASE 9: Frontend Interactive Experience, Replanning & User Database

1. **Multi-Page Trip Dashboard (`frontend/src/pages/TripLayout.tsx`)**:
   - Displays dedicated tabs: **Transport**, **Hotels**, **Attractions**, **Weather**, **Budget**, **Itinerary**, and **Packing**.
   - **Mapbox GL JS Map (`frontend/src/components/TripMap.tsx`)** dynamically switches map layers (route arcs, hotel markers, attraction pins) as the user switches tabs.
2. **Stateful Replan (`POST /replan` — `backend/graph/replan.py`)**:
   - Switching from Train to Cab/Flight reloads the saved `thread_id` checkpoint and recalculates only the budget without re-running parser/weather/attractions.
3. **Database-Persisted Packing List (`frontend/src/components/PackingList.tsx` & `backend/storage/packing_db.py`)**:
   - Includes default categories (*Clothing*, *Essentials*, *Toiletries*), 20 ready-to-use templates, custom lists, item quantities, and live progress bars.
   - Automatically syncs to `data/user_packing.db` via `GET /packing` and `PUT /packing` keyed by `(user_id, trip_key)` for signed-in users (with `localStorage` fallback for guests).
4. **Monitoring & Telemetry (`frontend/src/pages/StatsPage.tsx`)**:
   - `/monitoring` displays live active LLM model, plan counts, error counts, and cache hit ratio from `GET /stats`, alongside Prometheus metrics at `/metrics`.

---

## Quick Viva Closing Summary

> *"OTTER is not a simple LLM wrapper—it is a **LangGraph StateGraph-based Multi-Agent System** combining **Hinglish NLP Structured Slot Filling**, **7 Specialist Agents**, **3 decoupled MCP Tool Servers**, a **Self-Correcting Budget Loop**, **Mapbox Geospatial Visualization**, **Supabase JWT Authentication**, and **SQLite Per-User Persistence** inside a production-style FastAPI + React architecture."*
