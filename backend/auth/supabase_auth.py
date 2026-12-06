from functools import lru_cache
from typing import Optional

import httpx
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from backend import config

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache(maxsize=2)
def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    return PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True)


def is_supabase_configured() -> bool:
    return bool(config.SUPABASE_URL or config.SUPABASE_JWT_SECRET)


def _normalize_user(payload: dict) -> dict:
    return {
        "id": payload.get("sub") or payload.get("id"),
        "email": payload.get("email"),
        "role": payload.get("role", "authenticated"),
        "user_metadata": payload.get("user_metadata") or {},
    }


async def verify_supabase_token(token: str) -> dict:
    """Verify a Supabase Auth JWT using JWKS, HS256 secret, or /auth/v1/user."""
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing access token")

    if not is_supabase_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase authentication is not configured on the backend.",
        )

    # 1. Asymmetric JWKS verification (modern Supabase projects)
    if config.SUPABASE_URL:
        try:
            header = jwt.get_unverified_header(token)
            alg = header.get("alg", "")
            if alg and alg != "HS256":
                signing_key = _get_jwks_client(config.SUPABASE_URL).get_signing_key_from_jwt(token)
                payload = jwt.decode(
                    token,
                    signing_key.key,
                    algorithms=[alg],
                    audience="authenticated",
                )
                return _normalize_user(payload)
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.")
        except jwt.PyJWTError:
            pass
        except Exception:
            pass

    # 2. Legacy HS256 JWT secret verification
    if config.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                config.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
            )
            return _normalize_user(payload)
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.")
        except jwt.PyJWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}")

    # 3. Remote verification fallback via Supabase Auth REST endpoint
    if config.SUPABASE_URL and config.SUPABASE_ANON_KEY:
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.get(
                    f"{config.SUPABASE_URL}/auth/v1/user",
                    headers={
                        "Authorization": f"Bearer {token}",
                        "apikey": config.SUPABASE_ANON_KEY,
                    },
                )
            if resp.status_code == 200:
                return _normalize_user(resp.json())
        except httpx.HTTPError:
            pass

    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired Supabase token")


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return await verify_supabase_token(credentials.credentials)


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[dict]:
    if not credentials:
        if config.SUPABASE_REQUIRE_AUTH and is_supabase_configured():
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
        return None
    if credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authorization header")
    return await verify_supabase_token(credentials.credentials)
