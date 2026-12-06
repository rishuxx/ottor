import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parents[2] / "data" / "user_packing.db"


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS user_packing_lists (
            user_id TEXT NOT NULL,
            trip_key TEXT NOT NULL,
            trip_label TEXT NOT NULL DEFAULT '',
            lists_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (user_id, trip_key)
        )
        """
    )
    return conn


def get_packing_lists(user_id: str, trip_key: str) -> dict[str, Any] | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT trip_key, trip_label, lists_json, updated_at FROM user_packing_lists WHERE user_id = ? AND trip_key = ?",
            (user_id, trip_key),
        ).fetchone()
    if not row:
        return None
    return {
        "trip_key": row["trip_key"],
        "trip_label": row["trip_label"],
        "lists": json.loads(row["lists_json"]),
        "updated_at": row["updated_at"],
    }


def save_packing_lists(
    user_id: str, trip_key: str, trip_label: str, lists: list[dict[str, Any]]
) -> dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    payload = json.dumps(lists, ensure_ascii=False)
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO user_packing_lists (user_id, trip_key, trip_label, lists_json, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id, trip_key) DO UPDATE SET
                trip_label = excluded.trip_label,
                lists_json = excluded.lists_json,
                updated_at = excluded.updated_at
            """,
            (user_id, trip_key, trip_label, payload, now),
        )
        conn.commit()
    return {
        "trip_key": trip_key,
        "trip_label": trip_label,
        "lists": lists,
        "updated_at": now,
    }


def list_user_packing_trips(user_id: str) -> list[dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT trip_key, trip_label, lists_json, updated_at FROM user_packing_lists WHERE user_id = ? ORDER BY updated_at DESC",
            (user_id,),
        ).fetchall()
    result = []
    for row in rows:
        lists = json.loads(row["lists_json"])
        total = sum(len(cat.get("items") or []) for cat in lists)
        packed = sum(
            1 for cat in lists for item in (cat.get("items") or []) if item.get("packed")
        )
        result.append(
            {
                "trip_key": row["trip_key"],
                "trip_label": row["trip_label"],
                "list_count": len(lists),
                "packed_count": packed,
                "total_count": total,
                "updated_at": row["updated_at"],
            }
        )
    return result
