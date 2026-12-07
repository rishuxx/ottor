import time
from collections import Counter

import redis

from backend import config

_client = None
_last_attempt = 0.0
_RETRY_COOLDOWN_SECONDS = 5.0


def get_redis():
    """Connects to Redis with automatic retry/reconnect if Redis starts later."""
    global _client, _last_attempt
    if _client is not None:
        try:
            _client.ping()
            return _client
        except redis.RedisError:
            _client = None

    now = time.monotonic()
    if now - _last_attempt < _RETRY_COOLDOWN_SECONDS:
        return None

    _last_attempt = now
    try:
        client = redis.Redis.from_url(
            config.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=1,
            socket_timeout=1,
        )
        client.ping()
        _client = client
        return _client
    except (redis.RedisError, ValueError):
        return None


def get_redis_details() -> dict:
    """Collect real-time Redis server metrics, latency, memory, and key breakdown."""
    client = get_redis()
    base = {
        "connected": False,
        "url": config.REDIS_URL,
        "ping_ms": None,
        "version": None,
        "used_memory_human": None,
        "used_memory_bytes": None,
        "connected_clients": None,
        "total_keys": 0,
        "uptime_seconds": None,
        "keyspace_hits": 0,
        "keyspace_misses": 0,
        "cache_keys_total": 0,
        "cache_keys_by_prefix": {},
        "rate_limit_keys": 0,
        "rate_limit_per_minute": config.RATE_LIMIT_PER_MINUTE,
    }
    if client is None:
        return base

    try:
        t0 = time.perf_counter()
        client.ping()
        ping_ms = round((time.perf_counter() - t0) * 1000, 2)

        info_server = client.info("server")
        info_mem = client.info("memory")
        info_clients = client.info("clients")
        info_stats = client.info("stats")
        total_keys = client.dbsize()

        prefix_counts = Counter()
        rate_keys = 0
        scanned = 0
        for key in client.scan_iter(count=200):
            scanned += 1
            if key.startswith("cache:"):
                parts = key.split(":")
                prefix = parts[1] if len(parts) > 1 else "other"
                prefix_counts[prefix] += 1
            elif key.startswith("rate:"):
                rate_keys += 1
            if scanned >= 2000:
                break

        base.update(
            {
                "connected": True,
                "ping_ms": ping_ms,
                "version": info_server.get("redis_version"),
                "used_memory_human": info_mem.get("used_memory_human"),
                "used_memory_bytes": info_mem.get("used_memory"),
                "connected_clients": info_clients.get("connected_clients"),
                "total_keys": total_keys,
                "uptime_seconds": info_server.get("uptime_in_seconds"),
                "keyspace_hits": int(info_stats.get("keyspace_hits", 0)),
                "keyspace_misses": int(info_stats.get("keyspace_misses", 0)),
                "cache_keys_total": sum(prefix_counts.values()),
                "cache_keys_by_prefix": dict(prefix_counts.most_common(10)),
                "rate_limit_keys": rate_keys,
            }
        )
    except redis.RedisError:
        pass

    return base


def probe_redis() -> dict:
    """Execute a live write -> read -> delete probe on Redis to verify real round-trip I/O."""
    client = get_redis()
    if client is None:
        return {
            "ok": False,
            "error": "Redis is not connected",
            "ping_ms": None,
            "roundtrip_ms": None,
            "verified": False,
        }

    probe_key = f"otter:health:probe:{int(time.time() * 1000)}"
    probe_val = f"ok-{time.time_ns()}"
    try:
        t_ping = time.perf_counter()
        client.ping()
        ping_ms = round((time.perf_counter() - t_ping) * 1000, 2)

        t_io = time.perf_counter()
        client.set(probe_key, probe_val, ex=10)
        read_back = client.get(probe_key)
        client.delete(probe_key)
        roundtrip_ms = round((time.perf_counter() - t_io) * 1000, 2)

        return {
            "ok": read_back == probe_val,
            "ping_ms": ping_ms,
            "roundtrip_ms": roundtrip_ms,
            "verified": read_back == probe_val,
            "timestamp": time.strftime("%H:%M:%S"),
        }
    except redis.RedisError as e:
        return {
            "ok": False,
            "error": str(e),
            "ping_ms": None,
            "roundtrip_ms": None,
            "verified": False,
        }
