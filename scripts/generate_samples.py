import json
import os
from pathlib import Path
import time
import requests

API_URL = "http://127.0.0.1:8000"
OUTPUT_DIR = Path(__file__).resolve().parents[1] / "docs" / "api-samples"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def save_json(filename, data):
    target = OUTPUT_DIR / filename
    target.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved: {target} ({len(json.dumps(data))} bytes)")

def call_endpoint(method, path, payload=None, timeout=180, max_retries=3):
    url = f"{API_URL}{path}"
    for attempt in range(1, max_retries + 1):
        print(f"\n--> [{attempt}/{max_retries}] {method} {url} payload={payload}")
        start = time.time()
        try:
            if method == "GET":
                resp = requests.get(url, timeout=timeout)
            else:
                resp = requests.post(url, json=payload, timeout=timeout)
            elapsed = round(time.time() - start, 2)
            print(f"<-- Status: {resp.status_code} ({elapsed}s)")
            if resp.status_code == 200:
                return resp.json()
            print(f"Non-200 response: {resp.text[:300]}")
        except Exception as e:
            print(f"Exception: {e}")
        if attempt < max_retries:
            print("Retrying in 3 seconds...")
            time.sleep(3)
    resp.raise_for_status()
    return resp.json()

def should_fetch(filename):
    p = OUTPUT_DIR / filename
    return not (p.exists() and p.stat().st_size > 0)

def main():
    print("Starting sample data generation...")

    # 1. GET /health
    if should_fetch("health.json"):
        save_json("health.json", call_endpoint("GET", "/health"))

    # 2. POST /plan full_trip
    if should_fetch("plan_full_trip.json"):
        plan_full = call_endpoint("POST", "/plan", {
            "mode": "full_trip",
            "query": "pune se goa 5 din 2 log 60k budget, beaches"
        })
        save_json("plan_full_trip.json", plan_full)
    else:
        plan_full = json.loads((OUTPUT_DIR / "plan_full_trip.json").read_text(encoding="utf-8"))

    thread_id = plan_full.get("thread_id")
    print(f"Obtained thread_id: {thread_id}")

    # 3. POST /replan with thread_id & "Flight"
    if should_fetch("replan.json"):
        replan_data = call_endpoint("POST", "/replan", {
            "thread_id": thread_id,
            "selected_transport": "Flight"
        })
        save_json("replan.json", replan_data)

    # 4. POST /plan with incomplete query -> needs_clarification
    if should_fetch("plan_clarify.json"):
        clarify_data = call_endpoint("POST", "/plan", {
            "mode": "full_trip",
            "query": "goa trip"
        })
        save_json("plan_clarify.json", clarify_data)

    # 5. POST /plan transport mode
    if should_fetch("plan_transport.json"):
        transport_data = call_endpoint("POST", "/plan", {
            "mode": "transport",
            "query": "pune to goa 2 people"
        })
        save_json("plan_transport.json", transport_data)

    # 6. POST /plan hotels mode
    if should_fetch("plan_hotels.json"):
        hotels_data = call_endpoint("POST", "/plan", {
            "mode": "hotels",
            "query": "hotels in goa 3 days mid style"
        })
        save_json("plan_hotels.json", hotels_data)

    # 7. POST /plan weather mode
    if should_fetch("plan_weather.json"):
        weather_data = call_endpoint("POST", "/plan", {
            "mode": "weather",
            "query": "weather in goa 5 days"
        })
        save_json("plan_weather.json", weather_data)

    # 8. POST /plan activities mode
    if should_fetch("plan_activities.json"):
        activities_data = call_endpoint("POST", "/plan", {
            "mode": "activities",
            "query": "places to visit in jaipur"
        })
        save_json("plan_activities.json", activities_data)

    # 9. POST /plan budget mode
    budget_data = call_endpoint("POST", "/plan", {
        "mode": "budget",
        "query": "pune to goa 3 days 20k budget 2 people"
    })
    save_json("plan_budget.json", budget_data)

    # 10. GET /stats
    stats_data = call_endpoint("GET", "/stats")
    save_json("stats.json", stats_data)

    print("\nAll API samples successfully fetched and saved!")

if __name__ == "__main__":
    main()
