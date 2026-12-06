import os
import subprocess
import sys

def build_pdf():
    html_file = os.path.join(os.path.dirname(__file__), "..", "docs", "document_render.html")
    pdf_file = os.path.join(os.path.dirname(__file__), "..", "docs", "TripMate_AI_OTTER_Architecture.pdf")
    
    html_content = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>TripMate AI (OTTER) — System Architecture and Workflow Specification</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;500;600&display=swap');

@page {
    size: A4;
    margin: 20mm 18mm 22mm 18mm;
    @top-right {
        content: "TripMate AI (OTTER) — Architecture & Workflow";
        font-family: 'Crimson Pro', Georgia, serif;
        font-size: 8pt;
        font-style: italic;
        color: #555;
    }
    @bottom-center {
        content: counter(page);
        font-family: 'Crimson Pro', Georgia, serif;
        font-size: 9pt;
    }
}

* {
    box-sizing: border-box;
}

body {
    font-family: 'Crimson Pro', 'Times New Roman', Times, serif;
    font-size: 11pt;
    line-height: 1.5;
    color: #1a1a1a;
    background: #ffffff;
    margin: 0;
    padding: 0;
}

.header-container {
    text-align: center;
    border-bottom: 2px solid #222;
    padding-bottom: 14px;
    margin-bottom: 18px;
}

h1.main-title {
    font-size: 24pt;
    font-weight: 700;
    margin: 0 0 6px 0;
    letter-spacing: -0.5px;
    color: #0f172a;
}

.sub-title {
    font-size: 13pt;
    font-weight: 600;
    color: #334155;
    margin-bottom: 10px;
}

.meta-info {
    font-size: 9.5pt;
    color: #64748b;
    margin-top: 6px;
}

.abstract-wrapper {
    background: #f8fafc;
    border-left: 3.5px solid #0284c7;
    border-right: 1px solid #e2e8f0;
    border-top: 1px solid #e2e8f0;
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 18px;
    margin: 0 0 20px 0;
    border-radius: 4px;
    font-size: 10pt;
    line-height: 1.5;
    text-align: justify;
}

.abstract-lead {
    font-weight: 700;
    color: #0f172a;
    text-transform: uppercase;
    font-size: 8.5pt;
    letter-spacing: 0.5px;
}

h2 {
    font-size: 14pt;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 4px;
    margin-top: 24px;
    margin-bottom: 10px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

h3 {
    font-size: 12pt;
    font-weight: 600;
    color: #1e293b;
    margin-top: 16px;
    margin-bottom: 6px;
}

p {
    margin: 0 0 8px 0;
    text-align: justify;
}

table {
    width: 100%;
    border-collapse: collapse;
    margin: 14px 0 18px 0;
    font-size: 9pt;
}

thead th {
    background-color: #f1f5f9;
    color: #0f172a;
    font-weight: 700;
    text-align: left;
    padding: 8px 10px;
    border-top: 2px solid #0f172a;
    border-bottom: 1.5px solid #0f172a;
}

tbody td {
    padding: 7px 10px;
    border-bottom: 1px solid #e2e8f0;
    vertical-align: top;
}

tbody tr:last-child td {
    border-bottom: 2px solid #0f172a;
}

.tech-tag {
    font-family: 'JetBrains Mono', monospace;
    font-size: 8pt;
    background: #e2e8f0;
    color: #1e293b;
    padding: 1px 5px;
    border-radius: 3px;
    white-space: nowrap;
}

.code-listing {
    font-family: 'JetBrains Mono', monospace;
    font-size: 8pt;
    background: #0f172a;
    color: #f8fafc;
    border-radius: 6px;
    padding: 12px 14px;
    margin: 12px 0;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-x: auto;
}

.code-keyword { color: #f43f5e; font-weight: 600; }
.code-str { color: #38bdf8; }
.code-comment { color: #94a3b8; font-style: italic; }

.math-display {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    padding: 10px 14px;
    margin: 12px 0;
    text-align: center;
    font-size: 11pt;
    font-style: italic;
    border-radius: 4px;
}

.workflow-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #10b981;
    border-radius: 4px;
    padding: 10px 14px;
    margin-bottom: 10px;
}

.workflow-card-title {
    font-weight: 700;
    font-size: 10.5pt;
    color: #065f46;
    margin-bottom: 4px;
}

ul, ol {
    margin: 4px 0 10px 0;
    padding-left: 20px;
}

li {
    margin-bottom: 4px;
    font-size: 10.5pt;
}

.page-break {
    page-break-before: always;
}
</style>
</head>
<body>

<div class="header-container">
    <h1 class="main-title">TripMate AI (OTTER)</h1>
    <div class="sub-title">Autonomous Multi-Agent Travel Planning System &amp; Deterministic Engine</div>
    <div class="meta-info">
        <strong>AntiGravity System Architecture &amp; Engineering Specification</strong> &bull; Version 5.0 (Production) &bull; October 2026
    </div>
</div>

<div class="abstract-wrapper">
    <span class="abstract-lead">Abstract &mdash;</span>
    This specification delivers an in-depth architectural and procedural analysis of <strong>TripMate AI (OTTER)</strong>, an autonomous multi-agent travel platform engineered specifically for domestic travel across India. The platform translates conversational English and Hinglish inputs into deterministic, weather-aligned, and cost-verified travel itineraries. TripMate coordinates seven specialized agents over a LangGraph directed state graph, executes decoupled external queries via Model Context Protocol (MCP) servers, separates heuristic reasoning from mathematical computation to eliminate hallucinated pricing, and provides rapid sub-second partial re-planning through thread-keyed SQLite state checkpoints.
</div>

<h2>1. Complete Technology Stack Matrix</h2>
<p>The system is organized into a modular, decoupled architecture where each layer addresses a specific computing, orchestration, or rendering mandate:</p>

<table>
    <thead>
        <tr>
            <th style="width: 18%;">System Layer</th>
            <th style="width: 32%;">Technologies &amp; Libraries</th>
            <th style="width: 50%;">Technical Mandate &amp; Execution Role</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td><strong>Client Interface</strong></td>
            <td><span class="tech-tag">React 19</span> <span class="tech-tag">TypeScript 5.8</span> <span class="tech-tag">Vite 8.3</span> <span class="tech-tag">TailwindCSS</span></td>
            <td>Interactive Single Page Application (SPA), state management, dynamic trip inputs, active loading steppers, transport mode selector, and responsive day-by-day itinerary timeline.</td>
        </tr>
        <tr>
            <td><strong>API Gateway</strong></td>
            <td><span class="tech-tag">FastAPI (ASGI)</span> <span class="tech-tag">Uvicorn</span> <span class="tech-tag">Pydantic v2</span></td>
            <td>Asynchronous REST endpoints (<code>/plan</code>, <code>/replan</code>, <code>/parse</code>, <code>/health</code>, <code>/stats</code>), correlation tracing (<code>X-Request-ID</code>), CORS middleware, and input sanitization.</td>
        </tr>
        <tr>
            <td><strong>Agent Orchestrator</strong></td>
            <td><span class="tech-tag">LangGraph StateGraph</span> <span class="tech-tag">LangChain Core</span></td>
            <td>Cyclic/Acyclic graph state machine, concurrent agent fan-out, conditional retry routing, and asynchronous state checkpointing.</td>
        </tr>
        <tr>
            <td><strong>LLM Inference</strong></td>
            <td><span class="tech-tag">Groq Cloud (openai/gpt-oss-20b)</span> <span class="tech-tag">Ollama</span></td>
            <td>Low-latency structured output extraction (<code>with_structured_output</code>), transport mode selection rationale, and qualitative itinerary narrative generation.</td>
        </tr>
        <tr>
            <td><strong>Protocol Layer</strong></td>
            <td><span class="tech-tag">Model Context Protocol (MCP)</span> <span class="tech-tag">Stdio Subprocess</span></td>
            <td>Standardized client-server abstraction running isolated Python micro-servers: <code>transport_server</code>, <code>weather_server</code>, and <code>places_server</code>.</td>
        </tr>
        <tr>
            <td><strong>External Data</strong></td>
            <td><span class="tech-tag">Open-Meteo API</span> <span class="tech-tag">OpenStreetMap (OSRM &amp; Overpass)</span></td>
            <td>Real-time 16-day meteorological forecasts, road distance and driving duration matrix, and regional Points of Interest (POI) catalog.</td>
        </tr>
        <tr>
            <td><strong>Persistence &amp; Cache</strong></td>
            <td><span class="tech-tag">SQLite (checkpoints.db)</span> <span class="tech-tag">Redis Cloud</span></td>
            <td>Full graph snapshot serialization by <code>thread_id</code>, sliding-window rate limiting, and tool response caching.</td>
        </tr>
        <tr>
            <td><strong>Observability</strong></td>
            <td><span class="tech-tag">Prometheus (/metrics)</span> <span class="tech-tag">ContextVar Tracing</span></td>
            <td>System latency metrics, agent execution node timings (<code>@timed_node</code>), and structured JSON audit logging.</td>
        </tr>
    </tbody>
</table>

<h2>2. End-to-End Sequential Workflow</h2>
<p>From the moment a traveler inputs a query until the customized itinerary is rendered on screen, the system executes seven sequential steps:</p>

<div class="workflow-card">
    <div class="workflow-card-title">Step 1: Input Ingestion &amp; UI Action (Frontend)</div>
    The traveler types an unformatted natural language query (e.g., <em>"pune se goa 3 days 2 people budget 40000 luxury beaches"</em>) into the React interface and chooses an execution mode (<code>full_trip</code>, <code>transport</code>, <code>hotels</code>, <code>weather</code>, <code>activities</code>, or <code>budget</code>). The client dispatches an HTTP POST request to <code>/plan</code>.
</div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 2: Ingress Guardrails &amp; Rate Limiting (FastAPI)</div>
    FastAPI intercepts the request:
    <ul>
        <li><strong>Traceability:</strong> Extracts or assigns an <code>x-request-id</code> and attaches it to Python <code>ContextVar</code>.</li>
        <li><strong>Rate Limiter:</strong> Validates user IP against Redis sliding-window limit (10 requests/minute).</li>
        <li><strong>Security:</strong> Scans string for prompt injection exploits, malicious script tags, and length thresholds using <code>check_input()</code>.</li>
    </ul>
</div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 3: LangGraph Execution Initialization</div>
    The backend constructs a unique session UUID (<code>thread_id</code>) and invokes the compiled state machine with the typed state dictionary <code>TripState</code>.
</div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 4: Query Parsing &amp; Geofence Validation</div>
    The <strong>Query Parser Agent</strong> uses Groq LLM structured outputs to populate canonical parameters: <code>origin</code>, <code>destination</code>, <code>days</code>, <code>travelers</code>, <code>budget_inr</code>, <code>travel_style</code>, and <code>interests</code>. It verifies locations with Nominatim geocoding to ensure destinations are in India. If parameters are missing, it triggers an interactive clarification card in the UI.
</div>

<div class="page-break"></div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 5: Parallel Fan-Out Execution</div>
    For <code>full_trip</code> mode, the supervisor router dispatches four agents concurrently:
    <ul>
        <li><strong>Transport Agent:</strong> Queries MCP <code>transport_server</code>. Calculates road distance via OSRM and compiles realistic fares for Flights, Trains (1A, 2A, 3A, SL), AC Buses, Cabs, and Self-Drive. An LLM step selects the recommended option.</li>
        <li><strong>Hotel Agent:</strong> Sizes required rooms ($R = \lceil N/2 \rceil$) and pairs the destination with accommodation options across budget, mid, and luxury tiers.</li>
        <li><strong>Weather Agent:</strong> Queries MCP <code>weather_server</code> (Open-Meteo) for a 16-day daily forecast (highs/lows, WMO weather codes, rain probability).</li>
        <li><strong>Activities Agent:</strong> Queries MCP <code>places_server</code> across a 3-tier fallback (Overpass API &rarr; Regional database &rarr; LLM) and categorizes spots as indoor or outdoor.</li>
    </ul>
</div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 6: Deterministic Budgeting &amp; Auto-Retry Feedback Loop</div>
    The <strong>Budget Agent</strong> executes pure Python calculations (no LLMs) to prevent hallucinated fares:
    <div class="math-display">
        Total = Cost<sub>transport</sub> + Cost<sub>hotel</sub> + (Daily Food &times; Travelers &times; Days) + (Daily Activities &times; Travelers &times; Days)
    </div>
    If the computed total exceeds the traveler's budget limit, the graph initiates a <strong>self-correction loop</strong>, branching back to the Hotel Agent to try a more economical accommodation tier (up to 2 retries).
</div>

<div class="workflow-card">
    <div class="workflow-card-title">Step 7: Weather-Synchronized Itinerary &amp; Checkpoint Persistence</div>
    The <strong>Itinerary Agent</strong> uses Groq LLM to synthesize day-by-day morning, afternoon, and evening timelines. Rainy days (&gt;45% rain chance) are assigned indoor attractions (museums, palaces), while clear days are assigned outdoor attractions (beaches, forts). The final state is committed to SQLite (<code>checkpoints.db</code>) and returned as JSON to React.
</div>

<h2>3. Sub-Second Partial Re-planning Protocol (POST /replan)</h2>
<p>When a user selects an alternate transport option on the frontend (e.g., switching from Bus to Flight):</p>
<ol>
    <li>The client sends <code>POST /replan</code> with the active <code>thread_id</code> and <code>selected_transport</code>.</li>
    <li>The backend pulls the state checkpoint directly from SQLite (<code>checkpoints.db</code>).</li>
    <li>External APIs (Open-Meteo, OSRM, Overpass) are bypassed completely.</li>
    <li>Only the <strong>Budget Agent</strong> and <strong>Itinerary Agent</strong> are re-executed.</li>
    <li>The client receives updated totals and refreshed timeline slots in approximately <strong>1.5 seconds</strong>.</li>
</ol>

<div class="code-listing"><span class="code-comment">// Sample Client Re-planning Request</span>
<span class="code-keyword">POST</span> /replan HTTP/1.1
Content-Type: application/json

{
  <span class="code-str">"thread_id"</span>: <span class="code-str">"9f8a12e4-bc23-4e89-a23d-012984bbcd32"</span>,
  <span class="code-str">"selected_transport"</span>: <span class="code-str">"Flight"</span>
}

<span class="code-comment">// Result: Budget &amp; Itinerary recalculated deterministically in ~1.42s</span></div>

<h2>4. Observability, Security &amp; Guardrails</h2>
<ul>
    <li><strong>Prompt Injection Defense:</strong> Validates input text against typical jailbreak patterns and malicious formatting.</li>
    <li><strong>Output Sanity Guardrails:</strong> Verifies that all budget items are positive numbers, trip dates are chronologically ascending, and hotel nights match trip length.</li>
    <li><strong>Metrics &amp; Tracing:</strong> Standard Prometheus metrics on <code>/metrics</code>, timing wrappers (<code>@timed_node</code>) for every agent, and correlation IDs in HTTP response headers.</li>
</ul>

</body>
</html>"""

    with open(html_file, 'w', encoding='utf-8') as f:
        f.write(html_content)

    edge_bin = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if not os.path.exists(edge_bin):
        edge_bin = r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"

    cmd = [
        edge_bin,
        "--headless",
        "--disable-gpu",
        f"--print-to-pdf={pdf_file}",
        "--no-pdf-header-footer",
        os.path.abspath(html_file)
    ]
    
    print(f"Compiling PDF via Headless Edge...")
    result = subprocess.run(cmd, capture_output=True, text=True)
    if os.path.exists(pdf_file) and os.path.getsize(pdf_file) > 1000:
        print(f"SUCCESS: Generated PDF at {pdf_file} ({os.path.getsize(pdf_file):,} bytes)")
        if os.path.exists(html_file):
            os.remove(html_file)
        return True
    else:
        print(f"Failed with exit code: {result.returncode}")
        print("Stderr:", result.stderr)
        return False

if __name__ == "__main__":
    if build_pdf():
        sys.exit(0)
    else:
        sys.exit(1)
