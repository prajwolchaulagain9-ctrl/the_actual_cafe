from fastapi import Request
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from starlette.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.models.domain import AuditStatus
from app.utils.audit import write_audit_log


def rate_limit_key(request: Request) -> str:
    user_id = getattr(request.state, "rate_limit_user_id", None)
    if user_id:
        return f"user:{user_id}"
    return get_remote_address(request)


settings = get_settings()
limiter = Limiter(key_func=rate_limit_key, storage_uri=settings.redis_url)


async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    retry_after = "60"
    if hasattr(exc, "detail") and exc.detail:
        retry_after = str(getattr(exc, "retry_after", 60))
    async with AsyncSessionLocal() as db:
        try:
            await write_audit_log(
                db,
                request=request,
                action="rate_limit.exceeded",
                status=AuditStatus.failure,
                actor_id=getattr(request.state, "rate_limit_actor_id", None),
                actor_role=getattr(request.state, "rate_limit_actor_role", None),
                resource_type="endpoint",
                resource_id=request.url.path,
            )
            await db.commit()
        except Exception:
            await db.rollback()
    return JSONResponse(
        status_code=429,
        content={"error": {"code": "RATE_LIMITED", "message": f"Too many requests. Please wait {retry_after} seconds."}},
        headers={"Retry-After": retry_after},
    )
