from collections.abc import Awaitable, Callable

from fastapi import Request, Response

try:
    from secure import Secure
except ImportError:  # pragma: no cover
    Secure = None


AUTHENTICATED_PREFIXES = ("/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/reports", "/api/v1/staff", "/api/v1/settings")


class SecurityHeadersMiddleware:
    def __init__(self, app: Callable) -> None:
        self.app = app
        self.secure_headers = Secure() if Secure else None

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                header_values = {
                    b"strict-transport-security": b"max-age=31536000; includeSubDomains",
                    b"x-content-type-options": b"nosniff",
                    b"x-frame-options": b"DENY",
                    b"x-xss-protection": b"1; mode=block",
                    b"referrer-policy": b"strict-origin-when-cross-origin",
                    b"permissions-policy": b"camera=(), microphone=(), geolocation=()",
                    b"content-security-policy": b"default-src 'none'",
                }
                path = scope.get("path", "")
                if any(path.startswith(prefix) for prefix in AUTHENTICATED_PREFIXES):
                    header_values[b"cache-control"] = b"no-store"
                
                for k, v in header_values.items():
                    if not any(h[0].lower() == k for h in headers):
                        headers.append((k, v))
                
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_wrapper)

