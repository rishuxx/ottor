import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parents[2] / "data" / "user_memory.db"
MAX_HISTORY_PER_USER = 25


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_memory (
                user_id TEXT PRIMARY KEY,
                home_city TEXT NOT NULL DEFAULT '',
                travel_style TEXT NOT NULL DEFAULT '',
                typical_budget_inr INTEGER,
                default_travelers INTEGER,
                favorite_interests_json TEXT NOT NULL DEFAULT '[]',
                recent_destinations_json TEXT NOT NULL DEFAULT '[]',
                notes TEXT NOT NULL DEFAULT '',
                auto_apply INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_saved_trips (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                thread_id TEXT NOT NULL,
                title TEXT NOT NULL,
                query TEXT NOT NULL DEFAULT '',
                mode TEXT NOT NULL DEFAULT 'full_trip',
                origin TEXT NOT NULL DEFAULT '',
                destination TEXT NOT NULL DEFAULT '',
                days INTEGER,
                budget_inr INTEGER,
                travel_style TEXT NOT NULL DEFAULT '',
                plan_json TEXT NOT NULL,
                saved_at TEXT NOT NULL,
                UNIQUE(user_id, thread_id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_trip_history (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                thread_id TEXT NOT NULL,
                query TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'full_trip',
                origin TEXT NOT NULL DEFAULT '',
                destination TEXT NOT NULL DEFAULT '',
                days INTEGER,
                budget_inr INTEGER,
                outcome TEXT NOT NULL DEFAULT 'ok',
                plan_json TEXT NOT NULL,
                searched_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_saved_user_time ON user_saved_trips(user_id, saved_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_history_user_time ON user_trip_history(user_id, searched_at DESC)"
        )
        yield conn
    finally:
        conn.close()


def _default_memory() -> dict[str, Any]:
    return {
        "home_city": "",
        "travel_style": "",
        "typical_budget_inr": None,
        "default_travelers": None,
        "favorite_interests": [],
        "recent_destinations": [],
        "notes": "",
        "auto_apply": True,
        "updated_at": None,
    }


def _row_to_memory(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "home_city": row["home_city"] or "",
        "travel_style": row["travel_style"] or "",
        "typical_budget_inr": row["typical_budget_inr"],
        "default_travelers": row["default_travelers"],
        "favorite_interests": json.loads(row["favorite_interests_json"] or "[]"),
        "recent_destinations": json.loads(row["recent_destinations_json"] or "[]"),
        "notes": row["notes"] or "",
        "auto_apply": bool(row["auto_apply"]),
        "updated_at": row["updated_at"],
    }


# ---------- User Travel Memory ----------

def get_user_memory(user_id: str) -> dict[str, Any]:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM user_memory WHERE user_id = ?", (user_id,)
        ).fetchone()
    return _row_to_memory(row) if row else _default_memory()


def save_user_memory(user_id: str, data: dict[str, Any]) -> dict[str, Any]:
    existing = get_user_memory(user_id)
    now = _now_iso()

    home_city = str(data.get("home_city", existing["home_city"]) or "").strip()
    travel_style = str(data.get("travel_style", existing["travel_style"]) or "").strip().lower()
    if travel_style not in ("", "budget", "mid", "luxury"):
        travel_style = existing["travel_style"]

    typical_budget = data.get("typical_budget_inr", existing["typical_budget_inr"])
    if typical_budget is not None and typical_budget <= 0:
        typical_budget = None

    default_travelers = data.get("default_travelers", existing["default_travelers"])
    if default_travelers is not None and default_travelers <= 0:
        default_travelers = None

    raw_interests = data.get("favorite_interests", existing["favorite_interests"])
    interests = []
    seen = set()
    for item in (raw_interests or []):
        cleaned = str(item).strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            interests.append(cleaned)

    recent_destinations = data.get("recent_destinations", existing["recent_destinations"]) or []
    notes = str(data.get("notes", existing["notes"]) or "").strip()
    auto_apply = 1 if data.get("auto_apply", existing["auto_apply"]) else 0

    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO user_memory (
                user_id, home_city, travel_style, typical_budget_inr, default_travelers,
                favorite_interests_json, recent_destinations_json, notes, auto_apply, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                home_city = excluded.home_city,
                travel_style = excluded.travel_style,
                typical_budget_inr = excluded.typical_budget_inr,
                default_travelers = excluded.default_travelers,
                favorite_interests_json = excluded.favorite_interests_json,
                recent_destinations_json = excluded.recent_destinations_json,
                notes = excluded.notes,
                auto_apply = excluded.auto_apply,
                updated_at = excluded.updated_at
            """,
            (
                user_id,
                home_city,
                travel_style,
                typical_budget,
                default_travelers,
                json.dumps(interests, ensure_ascii=False),
                json.dumps(recent_destinations[:12], ensure_ascii=False),
                notes,
                auto_apply,
                now,
            ),
        )
        conn.commit()
    return get_user_memory(user_id)


def learn_from_trip(user_id: str, trip: dict[str, Any] | None) -> dict[str, Any]:
    """Automatically enrich a user's memory profile from a completed trip."""
    if not trip:
        return get_user_memory(user_id)

    current = get_user_memory(user_id)
    home_city = current["home_city"] or (trip.get("origin") or "").strip()
    travel_style = current["travel_style"]
    if not travel_style and trip.get("travel_style") in ("budget", "mid", "luxury"):
        travel_style = trip["travel_style"]

    interests = list(current["favorite_interests"])
    existing_lower = {i.lower() for i in interests}
    for interest in trip.get("interests") or []:
        cleaned = str(interest).strip()
        if cleaned and cleaned.lower() not in existing_lower:
            existing_lower.add(cleaned.lower())
            interests.append(cleaned)
    interests = interests[:12]

    recent = list(current["recent_destinations"])
    dest = (trip.get("destination") or "").strip()
    if dest:
        recent = [d for d in recent if d.lower() != dest.lower()]
        recent.insert(0, dest)
    recent = recent[:10]

    return save_user_memory(
        user_id,
        {
            "home_city": home_city,
            "travel_style": travel_style,
            "typical_budget_inr": current["typical_budget_inr"],
            "default_travelers": current["default_travelers"],
            "favorite_interests": interests,
            "recent_destinations": recent,
            "notes": current["notes"],
            "auto_apply": current["auto_apply"],
        },
    )


def delete_user_memory(user_id: str) -> dict[str, Any]:
    with _connect() as conn:
        conn.execute("DELETE FROM user_memory WHERE user_id = ?", (user_id,))
        conn.commit()
    return _default_memory()


# ---------- Saved Trips ----------

def _build_title(origin: str, destination: str, days: int | None, fallback_query: str) -> str:
    if origin and destination:
        base = f"{origin} → {destination}"
    elif destination:
        base = destination
    else:
        base = fallback_query[:48] or "Saved Trip"
    return f"{base} ({days}d)" if days else base


def _row_to_saved_summary(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "thread_id": row["thread_id"],
        "title": row["title"],
        "query": row["query"],
        "mode": row["mode"],
        "origin": row["origin"],
        "destination": row["destination"],
        "days": row["days"],
        "budget_inr": row["budget_inr"],
        "travel_style": row["travel_style"],
        "saved_at": row["saved_at"],
    }


def save_user_trip(
    user_id: str,
    thread_id: str,
    query: str,
    mode: str,
    plan: dict[str, Any],
    title: str = "",
) -> dict[str, Any]:
    trip = plan.get("trip") or {}
    origin = str(trip.get("origin") or "").strip()
    destination = str(trip.get("destination") or "").strip()
    days = trip.get("days")
    budget_inr = trip.get("budget_inr") or (plan.get("budget") or {}).get("total")
    travel_style = str(trip.get("travel_style") or "").strip()
    final_title = title.strip() or _build_title(origin, destination, days, query)
    now = _now_iso()
    payload = json.dumps(plan, ensure_ascii=False)

    with _connect() as conn:
        existing = conn.execute(
            "SELECT id FROM user_saved_trips WHERE user_id = ? AND thread_id = ?",
            (user_id, thread_id),
        ).fetchone()
        trip_id = existing["id"] if existing else uuid.uuid4().hex[:12]

        conn.execute(
            """
            INSERT INTO user_saved_trips (
                id, user_id, thread_id, title, query, mode, origin, destination,
                days, budget_inr, travel_style, plan_json, saved_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, thread_id) DO UPDATE SET
                title = excluded.title,
                query = excluded.query,
                mode = excluded.mode,
                origin = excluded.origin,
                destination = excluded.destination,
                days = excluded.days,
                budget_inr = excluded.budget_inr,
                travel_style = excluded.travel_style,
                plan_json = excluded.plan_json,
                saved_at = excluded.saved_at
            """,
            (
                trip_id,
                user_id,
                thread_id,
                final_title,
                query,
                mode,
                origin,
                destination,
                days,
                budget_inr,
                travel_style,
                payload,
                now,
            ),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM user_saved_trips WHERE id = ? AND user_id = ?",
            (trip_id, user_id),
        ).fetchone()

    return _row_to_saved_summary(row)


def list_saved_trips(user_id: str) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM user_saved_trips WHERE user_id = ? ORDER BY saved_at DESC",
            (user_id,),
        ).fetchall()
    return [_row_to_saved_summary(r) for r in rows]


def get_saved_trip(user_id: str, trip_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM user_saved_trips WHERE user_id = ? AND (id = ? OR thread_id = ?)",
            (user_id, trip_id, trip_id),
        ).fetchone()
    if not row:
        return None
    item = _row_to_saved_summary(row)
    item["plan"] = json.loads(row["plan_json"])
    return item


def delete_saved_trip(user_id: str, trip_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM user_saved_trips WHERE user_id = ? AND (id = ? OR thread_id = ?)",
            (user_id, trip_id, trip_id),
        )
        conn.commit()
        return cur.rowcount > 0


# ---------- Last Trip Search & Recent History ----------

def _row_to_history_summary(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "thread_id": row["thread_id"],
        "query": row["query"],
        "mode": row["mode"],
        "origin": row["origin"],
        "destination": row["destination"],
        "days": row["days"],
        "budget_inr": row["budget_inr"],
        "outcome": row["outcome"],
        "searched_at": row["searched_at"],
    }


def record_trip_search(
    user_id: str,
    thread_id: str,
    query: str,
    mode: str,
    outcome: str,
    plan: dict[str, Any],
) -> dict[str, Any]:
    trip = plan.get("trip") or {}
    origin = str(trip.get("origin") or "").strip()
    destination = str(trip.get("destination") or "").strip()
    days = trip.get("days")
    budget_inr = trip.get("budget_inr") or (plan.get("budget") or {}).get("total")
    now = _now_iso()
    history_id = uuid.uuid4().hex[:12]
    payload = json.dumps(plan, ensure_ascii=False)

    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO user_trip_history (
                id, user_id, thread_id, query, mode, origin, destination,
                days, budget_inr, outcome, plan_json, searched_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                history_id,
                user_id,
                thread_id,
                query,
                mode,
                origin,
                destination,
                days,
                budget_inr,
                outcome,
                payload,
                now,
            ),
        )
        # Keep only the most recent MAX_HISTORY_PER_USER entries per user
        conn.execute(
            """
            DELETE FROM user_trip_history
            WHERE user_id = ? AND id NOT IN (
                SELECT id FROM user_trip_history
                WHERE user_id = ?
                ORDER BY searched_at DESC
                LIMIT ?
            )
            """,
            (user_id, user_id, MAX_HISTORY_PER_USER),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM user_trip_history WHERE id = ?", (history_id,)
        ).fetchone()
    return _row_to_history_summary(row)


def update_trip_plan_by_thread(user_id: str, thread_id: str, plan: dict[str, Any]) -> None:
    """Keep saved trip and latest history entry synced after a /replan."""
    payload = json.dumps(plan, ensure_ascii=False)
    now = _now_iso()
    with _connect() as conn:
        conn.execute(
            "UPDATE user_saved_trips SET plan_json = ?, saved_at = ? WHERE user_id = ? AND thread_id = ?",
            (payload, now, user_id, thread_id),
        )
        conn.execute(
            "UPDATE user_trip_history SET plan_json = ?, outcome = 'replan', searched_at = ? WHERE user_id = ? AND thread_id = ?",
            (payload, now, user_id, thread_id),
        )
        conn.commit()


def list_trip_history(user_id: str, limit: int = 15) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM user_trip_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT ?",
            (user_id, limit),
        ).fetchall()
    return [_row_to_history_summary(r) for r in rows]


def get_last_trip_search(user_id: str) -> dict[str, Any] | None:
    """Return the user's most recent successful trip search with its full plan payload."""
    with _connect() as conn:
        row = conn.execute(
            """
            SELECT * FROM user_trip_history
            WHERE user_id = ? AND outcome IN ('ok', 'replan')
            ORDER BY searched_at DESC
            LIMIT 1
            """,
            (user_id,),
        ).fetchone()
        if not row:
            row = conn.execute(
                "SELECT * FROM user_trip_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT 1",
                (user_id,),
            ).fetchone()
    if not row:
        return None
    item = _row_to_history_summary(row)
    item["plan"] = json.loads(row["plan_json"])
    return item


def get_history_item(user_id: str, history_id: str) -> dict[str, Any] | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM user_trip_history WHERE user_id = ? AND (id = ? OR thread_id = ?)",
            (user_id, history_id, history_id),
        ).fetchone()
    if not row:
        return None
    item = _row_to_history_summary(row)
    item["plan"] = json.loads(row["plan_json"])
    return item


def delete_history_item(user_id: str, history_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM user_trip_history WHERE user_id = ? AND id = ?",
            (user_id, history_id),
        )
        conn.commit()
        return cur.rowcount > 0


def clear_trip_history(user_id: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM user_trip_history WHERE user_id = ?", (user_id,)
        )
        conn.commit()
        return cur.rowcount
