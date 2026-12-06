import asyncio

import jwt
import pytest
from fastapi import HTTPException

from backend import config
from backend.auth import supabase_auth


def test_verify_hs256_token(monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_URL", "")
    monkeypatch.setattr(config, "SUPABASE_JWT_SECRET", "test-secret-key-at-least-32-bytes!")

    token = jwt.encode(
        {
            "sub": "user-123",
            "email": "traveler@example.com",
            "role": "authenticated",
            "aud": "authenticated",
        },
        "test-secret-key-at-least-32-bytes!",
        algorithm="HS256",
    )

    user = asyncio.run(supabase_auth.verify_supabase_token(token))
    assert user["id"] == "user-123"
    assert user["email"] == "traveler@example.com"
    assert user["role"] == "authenticated"


def test_verify_invalid_token_raises_401(monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_URL", "")
    monkeypatch.setattr(config, "SUPABASE_JWT_SECRET", "test-secret-key-at-least-32-bytes!")

    with pytest.raises(HTTPException) as exc:
        asyncio.run(supabase_auth.verify_supabase_token("invalid.jwt.token"))
    assert exc.value.status_code == 401


def test_optional_user_allows_anonymous_by_default(monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_REQUIRE_AUTH", False)
    assert asyncio.run(supabase_auth.get_optional_user(None)) is None


def test_optional_user_enforces_when_required(monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_REQUIRE_AUTH", True)
    monkeypatch.setattr(config, "SUPABASE_URL", "https://example.supabase.co")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(supabase_auth.get_optional_user(None))
    assert exc.value.status_code == 401
