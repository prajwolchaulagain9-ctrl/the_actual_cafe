"""Utilities for building public URLs."""
from __future__ import annotations

from urllib.parse import urlsplit

from fastapi import Request

from app.core.config import Settings

_LOCALHOST_HOSTS = {'localhost', '127.0.0.1', '0.0.0.0', '::1'}


def _normalize_origin(value: str | None) -> str | None:
    if not value:
        return None
    candidate = value.strip()
    if not candidate:
        return None
    parsed = urlsplit(candidate)
    if parsed.scheme and parsed.netloc:
        return f'{parsed.scheme}://{parsed.netloc}'.rstrip('/')
    return None


def _is_localhost_origin(origin: str) -> bool:
    host = urlsplit(origin).hostname
    return bool(host and host in _LOCALHOST_HOSTS)


def get_public_frontend_origin(settings: Settings, request: Request | None = None) -> str:
    """Return the browser-facing frontend origin for public links.

    In development we accept localhost values. In production we prefer the
    request's public origin headers when available and reject localhost fallbacks.
    """
    candidates: list[str | None] = []
    if request is not None:
        origin = request.headers.get('origin')
        referer = request.headers.get('referer')
        forwarded_host = request.headers.get('x-forwarded-host')
        forwarded_proto = request.headers.get('x-forwarded-proto')
        if forwarded_host and forwarded_proto:
            candidates.append(f'{forwarded_proto}://{forwarded_host}')
        candidates.extend([origin, referer])
    candidates.append(settings.frontend_url)

    is_production = settings.environment.strip().lower() == 'production'
    for candidate in candidates:
        normalized = _normalize_origin(candidate)
        if not normalized:
            continue
        if is_production and _is_localhost_origin(normalized):
            continue
        return normalized

    fallback = _normalize_origin(settings.frontend_url)
    if fallback:
        if is_production and _is_localhost_origin(fallback):
            raise ValueError('FRONTEND_URL must be set to the deployed frontend origin in production.')
        return fallback
    raise ValueError('Unable to determine frontend origin.')
