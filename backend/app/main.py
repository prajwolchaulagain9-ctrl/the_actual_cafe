import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from starlette.responses import JSONResponse

from app.api.v1.audit_logs import router as audit_logs_router
from app.api.v1.auth import router as auth_router
from app.api.v1.cafes import router as cafes_router
from app.api.v1.customers import router as customers_router
from app.api.v1.discounts import router as discounts_router
from app.api.v1.expenses import router as expenses_router
from app.api.v1.inventory import router as inventory_router
from app.api.v1.kot import router as kot_router
from app.api.v1.loyalty import router as loyalty_router
from app.api.v1.menu import router as menu_router
from app.api.v1.notifications import router as notifications_router
from app.api.v1.orders import router as orders_router
from app.api.v1.platform import router as platform_router
from app.api.v1.qr import router as qr_router
from app.api.v1.reports import router as reports_router
from app.api.v1.reviews import router as reviews_router
from app.api.v1.scans import router as scans_router
from app.api.v1.settings import router as settings_router
from app.api.v1.staff import router as staff_router
from app.api.v1.tables import router as tables_router
from app.core.config import get_settings
from app.core.database import warm_pool
from app.core.headers import SecurityHeadersMiddleware
from app.core.rate_limit import limiter, rate_limit_exceeded_handler
from app.core.redis import get_redis_client
from app.socket.server import socket_app

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await warm_pool()
    await get_redis_client()
    yield


app = FastAPI(title="Swad Link", version="0.1.0", lifespan=lifespan)
app.state.limiter = limiter

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
    expose_headers=["X-Total-Count", "X-Process-Time-Ms", "Server-Timing"],
    max_age=600,
)



@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.1f}"
    response.headers["Server-Timing"] = f"app;dur={elapsed_ms:.1f}"
    if elapsed_ms >= 1000:
        print(f"slow_request method={request.method} path={request.url.path} elapsed_ms={elapsed_ms:.1f}")
    return response

@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict) and "code" in exc.detail and "message" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})
    return JSONResponse(status_code=exc.status_code, content={"error": {"code": "HTTP_ERROR", "message": str(exc.detail)}})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "VALIDATION_ERROR", "message": "Please check the submitted fields.", "fields": exc.errors()}},
    )


@app.exception_handler(RateLimitExceeded)
async def slowapi_rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return await rate_limit_exceeded_handler(request, exc)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "INTERNAL_SERVER_ERROR", "message": "Something went wrong on our end. Please try again."}},
    )


@app.get("/")
async def root() -> dict[str, str]:
    return {"service": "Swad Link API", "version": "0.1.0", "status": "running"}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(auth_router, prefix="/api/v1")
app.include_router(cafes_router, prefix="/api/v1")
app.include_router(platform_router, prefix="/api/v1")
app.include_router(menu_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")
app.include_router(tables_router, prefix="/api/v1")
app.include_router(orders_router, prefix="/api/v1")
app.include_router(qr_router, prefix="/api/v1")
app.include_router(loyalty_router, prefix="/api/v1")
app.include_router(reviews_router, prefix="/api/v1")
app.include_router(kot_router, prefix="/api/v1")
app.include_router(customers_router, prefix="/api/v1")
app.include_router(staff_router, prefix="/api/v1")
app.include_router(settings_router, prefix="/api/v1")
app.include_router(reports_router, prefix="/api/v1")
app.include_router(scans_router, prefix="/api/v1")
app.include_router(inventory_router, prefix="/api/v1")
app.include_router(discounts_router, prefix="/api/v1")
app.include_router(expenses_router, prefix="/api/v1")
app.include_router(audit_logs_router, prefix="/api/v1")
app.mount("/socket.io", socket_app)
