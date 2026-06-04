import base64
import json
import os
import time
from typing import Any


_token: str | None = None
_expires_at: int | None = None
_previous_provider: str | None = None


def set_forgie_token(token: str) -> None:
    global _token, _expires_at, _previous_provider

    cleaned = (token or "").strip()
    if not cleaned:
        raise ValueError("Forgie SSO token is required.")

    _token = cleaned
    _expires_at = _decode_expiration(cleaned)
    current_provider = os.getenv("MODEL_PROVIDER", "huggingface").strip().lower()
    if current_provider != "forgie":
        _previous_provider = current_provider
    if _auto_select_enabled():
        os.environ["MODEL_PROVIDER"] = "forgie"


def get_forgie_token() -> str | None:
    global _token

    if _token and not is_forgie_token_expired():
        return _token
    if _token:
        clear_forgie_token()

    configured = (
        os.getenv("FORGIE_ID_TOKEN", "").strip()
        or os.getenv("CUSTOM_LLM_API_KEY", "").strip()
    )
    return configured or None


def clear_forgie_token() -> None:
    global _token, _expires_at, _previous_provider

    _token = None
    _expires_at = None
    if os.getenv("MODEL_PROVIDER", "").strip().lower() == "forgie" and _previous_provider:
        os.environ["MODEL_PROVIDER"] = _previous_provider
    _previous_provider = None


def is_forgie_token_expired() -> bool:
    return _expires_at is not None and int(time.time()) >= _expires_at


def get_forgie_status() -> dict[str, Any]:
    token = get_forgie_token()
    return {
        "connected": bool(token),
        "expires_at": _expires_at,
        "active_provider": os.getenv("MODEL_PROVIDER", "huggingface"),
        "model": os.getenv("FORGIE_MODEL", "azure.gpt-5.5"),
    }


def _auto_select_enabled() -> bool:
    return os.getenv("FORGIE_AUTO_SELECT_ON_LOGIN", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def _decode_expiration(token: str) -> int | None:
    try:
        payload = token.split(".")[1]
        payload += "=" * (-len(payload) % 4)
        claims = json.loads(base64.urlsafe_b64decode(payload).decode("utf-8"))
        expiration = claims.get("exp")
        return int(expiration) if expiration is not None else None
    except Exception:
        return None
