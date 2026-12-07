import ctypes
import os
import platform
import statistics
import sys
import threading
import time
from collections import defaultdict, deque

from prometheus_client import Counter, Histogram

# ---------- Prometheus metrics (scraped from /metrics) ----------
REQUESTS = Counter("otter_http_requests_total", "HTTP requests", ["path", "status"])
REQUEST_LATENCY = Histogram("otter_http_request_seconds", "HTTP request latency", ["path"],
                            buckets=(0.1, 0.5, 1, 2, 5, 10, 20, 40, 60, 120))
PLANS = Counter("otter_plans_total", "Plans created", ["mode", "outcome"])
LLM_FALLBACKS = Counter("otter_llm_fallbacks_total", "Times a fallback LLM answered")
NODE_LATENCY = Histogram("otter_agent_seconds", "Time spent in each agent", ["agent"],
                         buckets=(0.01, 0.1, 0.5, 1, 2, 5, 10, 20, 40, 60))

# ---------- In-memory real-time telemetry for the Monitoring page ----------
_samples = defaultdict(lambda: deque(maxlen=500))
_counts = defaultdict(int)
_status_buckets = defaultdict(int)
_fallback_by_model = defaultdict(int)
_request_timestamps = deque(maxlen=1000)
_recent_requests = deque(maxlen=15)
_recent_events = deque(maxlen=20)
STARTED_AT = time.time()

PARALLEL_AGENTS = ("weather", "transport", "hotels", "activities")


def _get_process_memory_mb() -> float | None:
    """Read real process resident memory (RSS) in MB without third-party dependencies."""
    try:
        if os.name == "nt":
            class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
                _fields_ = [
                    ("cb", ctypes.c_ulong),
                    ("PageFaultCount", ctypes.c_ulong),
                    ("PeakWorkingSetSize", ctypes.c_size_t),
                    ("WorkingSetSize", ctypes.c_size_t),
                    ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                    ("PagefileUsage", ctypes.c_size_t),
                    ("PeakPagefileUsage", ctypes.c_size_t),
                ]

            counters = PROCESS_MEMORY_COUNTERS()
            counters.cb = ctypes.sizeof(counters)
            kernel32 = ctypes.windll.kernel32
            psapi = ctypes.windll.psapi
            kernel32.GetCurrentProcess.restype = ctypes.c_void_p
            psapi.GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_ulong]
            psapi.GetProcessMemoryInfo.restype = ctypes.c_bool
            handle = kernel32.GetCurrentProcess()
            if psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb):
                return round(counters.WorkingSetSize / (1024 * 1024), 1)
        else:
            import resource
            rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
            # macOS reports bytes, Linux reports KiB
            divisor = (1024 * 1024) if sys.platform == "darwin" else 1024
            return round(rss / divisor, 1)
    except Exception:
        return None
    return None


def record_event(kind: str, message: str, level: str = "info"):
    _recent_events.appendleft(
        {
            "timestamp": time.strftime("%H:%M:%S"),
            "kind": kind,
            "message": message,
            "level": level,
        }
    )


def record_request(path: str, status: int, seconds: float, request_id: str = ""):
    REQUESTS.labels(path, str(status)).inc()
    REQUEST_LATENCY.labels(path).observe(seconds)
    _samples[("request", path)].append(seconds)
    _counts["requests"] += 1
    _request_timestamps.append(time.time())

    if status < 400:
        _status_buckets["2xx"] += 1
    elif status < 500:
        _status_buckets["4xx"] += 1
    else:
        _status_buckets["5xx"] += 1
        _counts["errors"] += 1

    # Exclude high-frequency polling of /stats and /health from clogging the recent feed if needed,
    # or include all meaningful routes while keeping the last 15 requests visible.
    _recent_requests.appendleft(
        {
            "timestamp": time.strftime("%H:%M:%S"),
            "path": path,
            "status": status,
            "duration_ms": round(seconds * 1000, 1),
            "request_id": request_id,
        }
    )


def record_plan(mode: str, outcome: str):
    PLANS.labels(mode, outcome).inc()
    _counts[f"plan:{mode}:{outcome}"] += 1
    level = "error" if outcome == "error" else ("warn" if outcome == "clarification" else "success")
    record_event("plan", f"{mode} -> {outcome}", level=level)


def record_fallback(model_name: str = "unknown"):
    LLM_FALLBACKS.inc()
    _counts["llm_fallbacks"] += 1
    _fallback_by_model[model_name] += 1
    record_event("llm_fallback", f"Switched to fallback model: {model_name}", level="warn")


def record_node(agent: str, seconds: float):
    NODE_LATENCY.labels(agent).observe(seconds)
    _samples[("agent", agent)].append(seconds)


def _summary(values) -> dict:
    raw = list(values)
    ordered = sorted(raw)
    p95 = ordered[min(len(ordered) - 1, int(len(ordered) * 0.95))]
    return {
        "count": len(ordered),
        "min_ms": round(ordered[0] * 1000),
        "avg_ms": round(statistics.mean(ordered) * 1000),
        "p95_ms": round(p95 * 1000),
        "max_ms": round(ordered[-1] * 1000),
        "last_ms": round(raw[-1] * 1000),
    }


def _orchestration_efficiency(agents_summary: dict) -> dict:
    present = [agents_summary[a]["avg_ms"] for a in PARALLEL_AGENTS if a in agents_summary]
    if len(present) < 2:
        return {
            "measured": False,
            "parallel_agents_count": len(present),
            "sequential_avg_ms": sum(present) if present else 0,
            "parallel_wall_ms": max(present) if present else 0,
            "time_saved_ms": 0,
            "speedup_factor": None,
        }
    seq_ms = sum(present)
    wall_ms = max(present)
    saved_ms = max(0, seq_ms - wall_ms)
    speedup = round(seq_ms / wall_ms, 2) if wall_ms > 0 else 1.0
    return {
        "measured": True,
        "parallel_agents_count": len(present),
        "sequential_avg_ms": seq_ms,
        "parallel_wall_ms": wall_ms,
        "time_saved_ms": saved_ms,
        "speedup_factor": speedup,
    }


def snapshot() -> dict:
    plans = defaultdict(dict)
    for key, value in _counts.items():
        if key.startswith("plan:"):
            _, mode, outcome = key.split(":")
            plans[mode][outcome] = value

    now = time.time()
    rpm = sum(1 for ts in _request_timestamps if now - ts <= 60.0)
    total_reqs = _counts["requests"]
    errors = _counts["errors"]
    success_rate = round(((total_reqs - errors) / total_reqs) * 100, 1) if total_reqs > 0 else 100.0

    agents_summary = {name: _summary(v) for (group, name), v in _samples.items() if group == "agent" and v}
    endpoints_summary = {name: _summary(v) for (group, name), v in _samples.items() if group == "request" and v}

    return {
        "uptime_seconds": round(now - STARTED_AT),
        "requests": total_reqs,
        "requests_per_minute": rpm,
        "errors": errors,
        "success_rate": success_rate,
        "status_codes": {
            "2xx": _status_buckets["2xx"],
            "4xx": _status_buckets["4xx"],
            "5xx": _status_buckets["5xx"],
        },
        "llm_fallbacks": _counts["llm_fallbacks"],
        "fallback_by_model": dict(_fallback_by_model),
        "plans": dict(plans),
        "endpoints": endpoints_summary,
        "agents": agents_summary,
        "orchestration": _orchestration_efficiency(agents_summary),
        "recent_requests": list(_recent_requests),
        "recent_events": list(_recent_events),
        "system": {
            "python_version": platform.python_version(),
            "platform": f"{platform.system()} {platform.release()}",
            "pid": os.getpid(),
            "threads": threading.active_count(),
            "memory_mb": _get_process_memory_mb(),
        },
    }
