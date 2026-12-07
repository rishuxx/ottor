# OTTER Project — 50 Viva & Interview Questions (with Short Answers)

---

## Section 1: OTTER Project Architecture, Flow & Commands (Q1–Q10)

**Q1. What is OTTER in one sentence?**  
**A:** OTTER is a multi-agent AI travel planner for India that converts plain English or Hinglish prompts into structured, map-backed trip plans (transport, hotels, attractions, weather, budget, itinerary, and saved packing lists).

**Q2. How do you run the backend and frontend separately from the terminal?**  
**A:**  
- **Backend:** `.venv\Scripts\activate` then `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload`  
- **Frontend:** `cd frontend` then `npm run dev`

**Q3. What happens when a user submits `"delhi se shimla 15K budget 5 din 2 log"`?**  
**A:** Frontend sends `POST /plan` → Rate limiter & input guardrails run → `parser_agent` extracts structured `TripQuery` JSON → 4 agents (`transport`, `hotels`, `weather`, `activities`) run in parallel via MCP → `budget_agent` computes costs (looping back to `hotels` if over budget) → `itinerary_agent` writes the daily plan → React renders tabs + Mapbox map.

**Q4. Where is the fixed JSON template for user queries defined?**  
**A:** In `backend/models/trip_query.py` using Pydantic's `TripQuery(BaseModel)` (`origin`, `destination`, `start_date`, `days`, `travelers`, `budget_inr`, `travel_style`, `interests`).

**Q5. How does OTTER handle missing details like missing destination or days?**  
**A:** `find_missing()` in `backend/agents/query_parser.py` checks required fields per mode; if any are missing, it sets `needs_clarification=True` and returns a follow-up question rendered by `ClarifyCard.tsx`.

**Q6. Why doesn't OTTER plan trips outside India?**  
**A:** `is_indian_place()` in `backend/guardrails/india_check.py` checks extracted cities against `data/indian_cities.json` and geocoding so out-of-scope foreign trips are politely rejected early.

**Q7. How does the Packing List persist data when a user signs in?**  
**A:** Frontend calls `GET /packing` and debounced `PUT /packing` with the user's Supabase JWT; FastAPI verifies the user ID and stores lists per `(user_id, trip_key)` in SQLite (`data/user_packing.db` via `backend/storage/packing_db.py`).

**Q8. How does Replanning (`/replan`) work without re-running the entire trip?**  
**A:** Every plan is checkpointed in SQLite under a `thread_id`. When a user switches transport (e.g., Train → Cab), `POST /replan` loads that checkpoint and recalculates only the budget.

**Q9. How does OTTER prevent blank hotel or attraction cards if an image API fails?**  
**A:** It uses a multi-tier image fallback chain: Google Places Photos API (`photoUri`) → Wikimedia Commons → Wikipedia `pageimages` → curated tier-matched hotel fallback photos.

**Q10. How do you check if the backend API is healthy and inspect all routes?**  
**A:** Visit `http://127.0.0.1:8000/health` for status (Redis, checkpointer, active model, auth) and `http://127.0.0.1:8000/docs` for interactive Swagger UI.

---

## Section 2: Generative AI, LLMs & NLP Concepts (Q11–Q20)

**Q11. What is an LLM (Large Language Model)?**  
**A:** A deep neural network based on the Transformer architecture trained on massive text corpora to predict tokens and perform reasoning, extraction, summarization, and generation.

**Q12. What NLP techniques are used in OTTER?**  
**A:** Code-Mixed (Hinglish) NLU, Named Entity Recognition (NER), Slot Filling, Entity Normalization (`15K → 15000`, `banglore → Bengaluru`), Few-Shot Prompting, and Constrained Structured JSON Decoding.

**Q13. What is Code-Mixed / Hinglish NLP?**  
**A:** Processing text where speakers mix two languages in one script (e.g., Hindi words like `se`, `dino`, `log`, `rupe` written in Roman script mixed with English).

**Q14. What is Few-Shot Prompting, and where did you use it?**  
**A:** Giving the LLM a few input→output examples inside the system prompt so it learns the exact extraction format. Used in `backend/prompts/parser_prompt.py` with 5 English/Hinglish examples.

**Q15. What is Structured Output (`with_structured_output`)?**  
**A:** Constraining the LLM to emit JSON strictly conforming to a Pydantic schema (`TripQuery`, `TransportChoice`), eliminating fragile regex parsing and broken JSON.

**Q16. What is LLM Hallucination, and how does OTTER minimize it?**  
**A:** Hallucination is when an LLM fabricates plausible-sounding but false facts. OTTER prevents it by grounding live data in external APIs via MCP tools and running budget math in deterministic Python instead of the LLM.

**Q17. What is Tokenization?**  
**A:** Splitting raw text into sub-word units (tokens) that the LLM converts into numerical IDs. Fewer tokens = lower latency and cost (which is why `_summarize_options_for_llm` compacts transport data before sending it to the LLM).

**Q18. What is RAG (Retrieval-Augmented Generation)?**  
**A:** Fetching external factual context first and passing it to the LLM to ground its answer. OTTER applies this pattern by retrieving live hotel, attraction, and weather records before generating the itinerary.

**Q19. What is Temperature in an LLM?**  
**A:** A decoding parameter controlling randomness (`0` = deterministic/factual for parsing; higher values like `0.7` = more creative phrasing).

**Q20. How does OTTER handle LLM API rate limits or downtime?**  
**A:** `backend/llm/provider.py` implements multi-model fallback—if the primary model fails or hits rate limits, it automatically falls back to secondary configured models (e.g., `gpt-4o-mini` → `gemini-flash-lite`).

---

## Section 3: LangGraph, Multi-Agent Systems & MCP (Q21–Q30)

**Q21. Why use a Multi-Agent architecture instead of one giant LLM prompt?**  
**A:** Single prompts fail on complex multi-constraint planning (as shown in the *TravelPlanner* ICML 2024 benchmark). Splitting into specialized agents enables parallel execution, deterministic math, modular debugging, and higher accuracy.

**Q22. How many agents does OTTER have?**  
**A:** 7 specialist agents (`parser`, `transport`, `hotels`, `weather`, `activities`, `budget`, `itinerary`) orchestrated by a deterministic supervisor (`backend/graph/supervisor.py`).

**Q23. How do agents communicate with each other in LangGraph?**  
**A:** Via a **Shared Blackboard State** (`TripState` in `backend/graph/state.py`). Agents read keys from `TripState` and return partial dicts that LangGraph merges automatically.

**Q24. What is `Annotated[list, operator.add]` in `TripState`?**  
**A:** A LangGraph state reducer. Because 4 agents run in parallel, `operator.add` appends their error lists safely instead of overwriting each other.

**Q25. What is Parallel Fan-Out in `backend/graph/builder.py`?**  
**A:** `route_after_parser` returns a list `["transport", "hotels", "weather", "activities"]`, instructing LangGraph to execute all 4 agents concurrently, reducing total wait time by ~3–4×.

**Q26. Explain OTTER's Self-Correcting Budget Loop.**  
**A:** In `backend/graph/supervisor.py`, `route_after_budget` checks `if state["budget"]["retrying"]: return "hotels"`. If total cost exceeds the user's budget, the graph automatically loops back to pick a cheaper hotel tier and recalculates.

**Q27. What is MCP (Model Context Protocol)?**  
**A:** An open standard protocol that decouples AI agents from external tools/data sources using standardized tool schemas over `stdio` or HTTP.

**Q28. How does OTTER use MCP?**  
**A:** `backend/tools/mcp_client.py` connects `MultiServerMCPClient` over `stdio` to 3 `FastMCP` servers (`transport_server.py`, `places_server.py`, `weather_server.py`). Agents call `await call_tool(name, args)`.

**Q29. What is a LangGraph Checkpointer?**  
**A:** A persistence layer (`AsyncSqliteSaver` or Redis) that snapshots graph state after each step under a `thread_id`, enabling stateful `/replan` without recomputing previous steps.

**Q30. What is the difference between LangChain and LangGraph?**  
**A:** LangChain builds individual LLM chains/prompts/parsers (`parser_prompt | llm`), while LangGraph orchestrates stateful multi-agent workflows with parallel branches, conditional edges, cycles/loops, and checkpoints.

---

## Section 4: FastAPI, Backend, Auth, Databases & Caching (Q31–Q40)

**Q31. Why did you choose FastAPI over Flask or Django?**  
**A:** FastAPI has native `async/await` concurrency (crucial for parallel LLM + API calls), automatic Pydantic validation, high ASGI performance, and auto-generated Swagger/OpenAPI docs.

**Q32. What is Uvicorn and ASGI?**  
**A:** ASGI (Asynchronous Server Gateway Interface) is Python's async web server standard, and Uvicorn is the lightweight ASGI server that runs FastAPI.

**Q33. What does `lifespan` in `backend/main.py` do?**  
**A:** It runs startup logic (`await get_graph()`) once before accepting traffic and cleanup logic (`await close_graph()`) gracefully on shutdown.

**Q34. What is CORS and why is `CORSMiddleware` needed?**  
**A:** Cross-Origin Resource Sharing is a browser security policy blocking requests across different ports/origins (`localhost:5173` → `127.0.0.1:8000`). `CORSMiddleware` sends headers allowing frontend requests.

**Q35. How does `Depends()` work in FastAPI?**  
**A:** Dependency Injection—FastAPI runs helper functions like `Depends(rate_limit)` or `Depends(get_current_user)` automatically before executing a route handler.

**Q36. How does JWT authentication with Supabase work in OTTER?**  
**A:** Frontend logs in via Supabase Auth and sends `Authorization: Bearer <JWT>`. Backend verifies the JWT signature via Supabase JWKS (`PyJWKClient`) in `backend/auth/supabase_auth.py` without storing user passwords locally.

**Q37. What databases are used in OTTER and why?**  
**A:**  
- **Supabase (Auth/Postgres):** User identity & authentication.  
- **SQLite:** Lightweight zero-config persistence for LangGraph checkpoints and per-user packing lists (`data/user_packing.db`).  
- **Redis (Optional):** High-speed TTL caching for geocoding/hotels/weather and rate limiting, with graceful fallback if offline.

**Q38. How does Rate Limiting protect your backend?**  
**A:** `backend/cache/rate_limiter.py` limits requests per client IP per minute to prevent API abuse and protect paid LLM/Google Maps quotas.

**Q39. What is Guardrails in an AI app?**  
**A:** Safety & validation checks before and after LLM calls—input guardrails (`input_checks.py`, `india_check.py`) block invalid/unsafe queries, and output guardrails (`output_checks.py`) flag warnings in generated plans.

**Q40. How do you monitor OTTER in production?**  
**A:** Middleware in `backend/main.py` tracks request latency, status codes, and `X-Request-ID`, exporting Prometheus metrics at `/metrics` and powering the live `/monitoring` dashboard via `/stats`.

---

## Section 5: Frontend, React, TypeScript, Vite & Geospatial (Q41–Q50)

**Q41. Why use React + TypeScript + Vite?**  
**A:** React builds modular component UIs, TypeScript catches schema mismatches at compile time (`tsc --noEmit`), and Vite provides instant dev startup/HMR and fast production builds.

**Q42. How is state shared across Trip pages without prop drilling?**  
**A:** Using React Context API (`AuthContext.tsx` for user session and `TripContext.tsx` for active trip, query, mode, and map focus).

**Q43. How does `ProtectedRoute.tsx` work?**  
**A:** It checks `useAuth()`; if no user is signed in, it redirects to `/login` while saving the intended destination so the user returns there after login.

**Q44. How does the interactive map (`TripMap.tsx`) stay synced with tabs?**  
**A:** `TripLayout.tsx` watches `location.pathname` (`/trip/transport`, `/trip/hotels`, `/trip/attractions`) and switches `mapLayerMode` so Mapbox GL JS renders the matching route arc or pins.

**Q45. How are distances and coordinates calculated in OTTER?**  
**A:** `mcp_servers/geo.py` resolves coordinates via curated `place_centers.json`, Nominatim (OSM), or Open-Meteo geocoding, and computes driving distances via OSRM with a Haversine great-circle fallback.

**Q46. Why did we optimize background images to `.webp`?**  
**A:** WebP achieves 60–80% smaller file sizes than PNG/JPEG (e.g., `hero-window.webp` is only `12.4 KB`), giving near-instant First Contentful Paint without slowing down the app.

**Q47. What is Debouncing, and where is it used in OTTER?**  
**A:** Delaying an API call until user actions pause (e.g., 450 ms in `PackingList.tsx`) so checking 5 items rapidly triggers 1 `PUT /packing` DB write instead of 5.

**Q48. What is `npm run lint` vs `npm run build` in `frontend/package.json`?**  
**A:** `npm run lint` runs `tsc --noEmit` to verify TypeScript types without emitting files; `npm run build` runs `vite build` to bundle minified production assets into `frontend/dist/`.

**Q49. What is the difference between `localStorage` and a backend SQLite database?**  
**A:** `localStorage` stays only inside one browser on one device (used for guest packing lists); SQLite (`user_packing.db`) persists on the server keyed by `user_id` so signed-in users keep their data across sessions/devices.

**Q50. If an examiner asks "What are the main limitations & future scope of OTTER?"**  
**A:** Limitations: estimated hotel/flight fares (no live GDS checkout), India-only scope, and Google Places Photos SKU dependency. Future scope: live OTA booking APIs, collaborative group trip sharing, PDF/Calendar export, and voice/regional Indian language input.
