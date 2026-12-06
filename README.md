# 🦦 TripMate AI (OTTER) — Multi-Agent Travel Companion

An autonomous, multi-agent AI travel planner designed specifically for Indian travel. Provide queries in natural English or Hinglish (e.g. *"pune se goa 5 din 2 log 60k budget, beaches"*), and TripMate coordinates 7 specialized agents to synthesize transport options, hotels, weather forecasts, attractions, budgets, and day-by-day itineraries with deterministic pricing and zero hallucinated fares.

![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12-7C3AED?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-1E0B33?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-Model_Context_Protocol-orange?style=flat-square)

---

## 🏛️ Architecture Overview

The system is built as a distributed multi-agent graph with decoupled frontend and backend layers:

```
┌─────────────────────────────────────────────────────────────┐
│                 React + TypeScript + Vite UI                │
│  (Hero, Stepper, Transport, Hotel, Weather, Itinerary, Bar) │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON
┌──────────────────────────────▼──────────────────────────────┐
│                    FastAPI Backend (:8000)                  │
│       /plan  •  /replan  •  /health  •  /stats  •  /docs     │
└──────────────────────────────┬──────────────────────────────┘
                               │
                LangGraph State Machine (7 Agents)
 ┌───────────────┬──────────────┬──────────────┬──────────────┐
 │  1. Parser    │ 2. Transport │ 3. Hotel     │ 4. Weather   │
 └───────┬───────┴──────┬───────┴──────┬───────┴──────┬───────┘
         │              │              │              │
 ┌───────┴───────┬──────┴───────┬──────┴──────────────┴───────┐
 │ 5. Activities │ 6. Budget    │ 7. Itinerary Timeline       │
 └───────────────┴──────────────┴─────────────────────────────┘
                               │
               Model Context Protocol (MCP) Servers
  • weather_server (Open-Meteo)
  • places_server  (OpenStreetMap / Overpass / Curated)
  • transport_server (OSRM routing / distance matrices)
                               │
                Storage & Checkpoint Layer
  • SQLite File Checkpointer (`data/checkpoints.db`)
  • Optional Redis Cloud (rate limiting & cache)
```

### The 7 Agents
1. **Query Parser Agent**: Extracts origin, destination, days, travelers, budget, style, and interests from natural language. Triggers interactive clarification if key parameters (like origin or duration) are missing.
2. **Transport Agent**: Evaluates Flight, Train, Bus, Cab, and Self-Drive options with realistic duration and distance-based fare calculations.
3. **Hotel Agent**: Selects accommodations matching the travel style (Budget, Mid, Luxury) and adjusts dynamically if over budget.
4. **Weather Agent**: Fetches 16-day meteorological forecasts for the destination via Open-Meteo.
5. **Activities Agent**: Discovers attractions using layered fallbacks: OpenStreetMap Overpass API → curated regional landmarks → LLM suggestions.
6. **Budget Agent**: Deterministically calculates total trip expenses (transport + lodging + food + sightseeing), validates against user limits, and provides saving tips.
7. **Itinerary Agent**: Generates day-by-day morning/afternoon/evening schedules, placing outdoor activities on dry days and indoor activities when rain is forecasted.

### Partial Re-planning (`POST /replan`)
When a user selects an alternative transport mode (e.g. switching from Bus to Flight), the backend retrieves the trip checkpoint from SQLite and re-runs only the Budget and Itinerary agents in ~2 seconds, without repeating expensive external API lookups.

---

## ⚙️ Environment Variables

### Root `.env` (Backend & Root CLI)
Create `.env` from [`.env.example`](file:///.env.example):
```env
# Primary LLM (Groq)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b

# Local LLM Fallback (Optional)
OLLAMA_MODEL=llama3.1
OLLAMA_BASE_URL=http://localhost:11434

# Backend Service URL
API_URL=http://localhost:8000
VITE_API_URL=http://127.0.0.1:8000

# Client identity for OSM / Nominatim
USER_AGENT=otter-travel-planner/1.0 (your-email@example.com)

# Optional Redis (Cache & Rate Limiting; falls back to memory/SQLite if omitted)
REDIS_URL=redis://localhost:6379
RATE_LIMIT_PER_MINUTE=10

# Optional LangSmith Observability
LANGSMITH_TRACING=false
LANGSMITH_API_KEY=your_langsmith_key_here
LANGSMITH_PROJECT=otter
```

### Frontend `.env` (`frontend/.env`)
Create `frontend/.env` from [`frontend/.env.example`](file:///frontend/.env.example):
```env
VITE_API_URL=http://127.0.0.1:8000
```

---

## 🚀 Quick Start

### 1. One-Click Startup Script

**On Windows:**
```cmd
start.bat
```

**On Linux / macOS:**
```bash
chmod +x start.sh
./start.sh
```

The startup scripts automatically activate the Python virtual environment, boot the FastAPI backend on `http://127.0.0.1:8000`, and start the Vite frontend on `http://localhost:5173`.

---

### 2. Manual Startup (Dual Terminals)

#### Terminal 1: FastAPI Backend
```bash
# Activate virtual environment
# Windows:
.venv\Scripts\activate
# Linux/macOS:
source .venv/bin/activate

# Install dependencies if not already installed
pip install -r requirements.txt

# Start backend server
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

#### Terminal 2: React Frontend
```bash
# Install dependencies from root or frontend directory
npm install

# Start Vite dev server
npm run dev
```

Visit **http://localhost:5173** to interact with the application.

---

## 🧪 Testing & Production Build

### Production Frontend Build
```bash
npm run build
```
Compiles TypeScript and bundles CSS/JS assets to `frontend/dist/`.

### Run Integration Test Suite
Verify backend health, all 6 modes, sample prompt execution, clarification handling, transport replanning, over-budget tags, and monitoring telemetry:
```bash
node test_integration.mjs
```

### Run Python Unit Tests
```bash
pytest tests/
```

---

## 📊 Monitoring & Telemetry

Navigate to **http://localhost:5173/monitoring** or click **Monitoring** in the top navigation bar to inspect live operational metrics:
- **Server KPIs**: Uptime, total requests processed, errors, and active plan threads.
- **Agent Latency Bar Chart**: Millisecond latency distribution across each of the 7 agents.
- **Cache Hit Ratio**: Redis caching performance (displays `Redis: Disabled / N/A` in standalone SQLite mode).

---

## 📁 Repository Structure

```text
otter_05/
├── backend/
│   ├── agents/           # 7 agents (parser, transport, hotel, weather, activities, budget, itinerary)
│   ├── api/              # FastAPI routes (/plan, /replan, /health, /stats)
│   ├── graph/            # LangGraph workflow, state schemas, checkpointer
│   ├── llm/              # LLM provider configuration and structured outputs
│   └── tools/            # MCP client connector
├── frontend/             # React + Vite + Tailwind application
│   ├── src/
│   │   ├── components/   # Hero, Stepper, TransportGrid, HotelCard, Weather, Itinerary, etc.
│   │   ├── api.ts        # Backend API client
│   │   ├── types.ts      # TypeScript interfaces conforming to API_CONTRACT.md
│   │   └── App.tsx       # Root view and state orchestration
│   ├── package.json      # Frontend package configuration
│   └── vite.config.ts    # Vite configuration
├── mcp_servers/          # MCP microservices for Weather, Places (OSM), and Transport
├── data/                 # Regional place datasets and local SQLite checkpoint storage
├── docs/                 # API contracts, architectural designs, and sample payloads
├── start.bat             # Windows one-click launcher
├── start.sh              # Unix one-click launcher
├── test_integration.mjs  # Automated end-to-end integration test runner
└── README.md             # Project documentation
```
