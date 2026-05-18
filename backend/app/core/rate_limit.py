"""Shared slowapi limiter — applied globally via SlowAPIMiddleware.

We deliberately don't decorate individual routes (the decorator wraps the
endpoint function with ``*args, **kwargs`` which hides FastAPI's body / Depends
introspection). The middleware approach reads ``default_limits`` from the
limiter and enforces them for every route, which is exactly what we want.
"""

from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings

_settings = get_settings()

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[f"{_settings.rate_limit_per_minute}/minute"],
    headers_enabled=True,
)
