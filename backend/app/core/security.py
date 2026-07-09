import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import Cookie, Depends, Header, HTTPException, Request, Response, status
from jose import JWTError, jwt
from passlib.context import CryptContext
from redis.asyncio import Redis
from sqlalchemy import Select, delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import set_committed_value

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.redis import get_redis, sanitize_redis_value
from app.models.domain import Cafe, PasswordHistory, User, UserRole
from app.schemas.auth import validate_password_policy

BRANCH_CONTEXT_HEADER = "X-Branch-Id"


def get_branch_context(request: Request) -> uuid.UUID | None:
    branch_id = request.headers.get(BRANCH_CONTEXT_HEADER)
    if not branch_id:
        return None
    try:
        return uuid.UUID(branch_id)
    except ValueError:
        return None


async def apply_branch_context(request: Request, db: AsyncSession, user: User) -> None:
    branch_id = get_branch_context(request)
    if branch_id is None or user.role == UserRole.customer:
        return
    branch = await db.get(Cafe, branch_id)
    if not branch:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Branch not found."})
    if user.role == UserRole.platform_admin:
        set_committed_value(user, "cafe_id", branch.id)
        return
    if user.cafe_id == branch.id:
        set_committed_value(user, "cafe_id", branch.id)
        return
    home_branch = await db.get(Cafe, user.cafe_id) if user.cafe_id else None
    if home_branch and home_branch.brand_id == branch.brand_id:
        set_committed_value(user, "cafe_id", branch.id)
        return
    raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have access to that branch."})


ACCESS_COOKIE = "access_token"
REFRESH_COOKIE = "refresh_token"
CSRF_COOKIE = "csrf_token"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=12)
ADMIN_ROLES = frozenset({UserRole.admin, UserRole.platform_admin})
STAFF_ROLES = frozenset({UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner, UserRole.branch_admin, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff, UserRole.cashier})
SERVICE_ROLES = frozenset({UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner, UserRole.branch_admin, UserRole.waiter, UserRole.staff, UserRole.cashier})
KITCHEN_ROLES = frozenset({UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner, UserRole.branch_admin, UserRole.kitchen_staff, UserRole.staff})
CAFE_MANAGER_ROLES = frozenset({UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner, UserRole.branch_admin})
ANALYTICS_ROLES = frozenset({UserRole.cafe_owner, UserRole.platform_admin, UserRole.admin})
CAFE_STAFF_ROLES = frozenset({UserRole.cafe_owner, UserRole.branch_admin, UserRole.admin, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff})
STAFF_MANAGED_ROLES = frozenset({UserRole.staff, UserRole.waiter, UserRole.kitchen_staff})
CUSTOMER_ROLE = UserRole.customer


def user_has_role(user: User | None, roles: frozenset[UserRole]) -> bool:
    return bool(user and user.role in roles)


def user_is_customer(user: User | None) -> bool:
    return bool(user and user.role == CUSTOMER_ROLE)


def user_is_staff(user: User | None) -> bool:
    return user_has_role(user, STAFF_ROLES)


def user_is_service_staff(user: User | None) -> bool:
    return user_has_role(user, SERVICE_ROLES)


def user_is_kitchen_staff(user: User | None) -> bool:
    return user_has_role(user, KITCHEN_ROLES)


def user_is_cafe_manager(user: User | None) -> bool:
    return user_has_role(user, CAFE_MANAGER_ROLES)
_BLACKLIST_NEGATIVE_CACHE: dict[str, float] = {}
_BLACKLIST_NEGATIVE_TTL_SECONDS = 30


def utc_now() -> datetime:
    return datetime.now(UTC)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return pwd_context.verify(password, password_hash)
    except (TypeError, ValueError):
        return False


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def _jwt_payload(*, user: User, token_type: str, expires_delta: timedelta, jti: str, csrf: str | None = None) -> dict[str, Any]:
    now = utc_now()
    payload: dict[str, Any] = {
        "sub": str(user.id),
        "role": user.role.value,
        "jti": jti,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "typ": token_type,
    }
    if csrf:
        payload["csrf"] = csrf
    return payload


def create_access_token(user: User, csrf: str, settings: Settings) -> tuple[str, str]:
    jti = str(uuid.uuid4())
    token = jwt.encode(
        _jwt_payload(
            user=user,
            token_type="access",
            expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
            jti=jti,
            csrf=csrf,
        ),
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return token, jti


def create_refresh_token(user: User, settings: Settings) -> tuple[str, str]:
    jti = str(uuid.uuid4())
    token = jwt.encode(
        _jwt_payload(
            user=user,
            token_type="refresh",
            expires_delta=timedelta(days=settings.refresh_token_expire_days),
            jti=jti,
        ),
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    return token, jti


def decode_token(token: str, settings: Settings) -> dict[str, Any]:
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Session expired. Please log in again."},
        ) from exc


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
    settings: Settings,
) -> None:
    is_prod = settings.environment.strip().lower() == "production"
    samesite_policy = "none" if is_prod else "lax"
    
    response.set_cookie(
        ACCESS_COOKIE,
        access_token,
        max_age=settings.access_token_expire_minutes * 60,
        httponly=True,
        secure=is_prod,
        samesite=samesite_policy,
        path="/",
    )
    response.set_cookie(
        REFRESH_COOKIE,
        refresh_token,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
        httponly=True,
        secure=is_prod,
        samesite=samesite_policy,
        path="/api/v1/auth",
    )
    response.set_cookie(
        CSRF_COOKIE,
        csrf_token,
        max_age=settings.access_token_expire_minutes * 60,
        httponly=False,
        secure=is_prod,
        samesite=samesite_policy,
        path="/",
    )


def clear_auth_cookies(response: Response, settings: Settings | None = None) -> None:
    is_prod = settings.environment.strip().lower() == "production" if settings else False
    samesite_policy = "none" if is_prod else "lax"
    for name, path in ((ACCESS_COOKIE, "/"), (REFRESH_COOKIE, "/api/v1/auth"), (CSRF_COOKIE, "/")):
        response.delete_cookie(name, path=path, secure=is_prod, samesite=samesite_policy)


async def store_refresh_token(redis: Redis, user_id: uuid.UUID, jti: str, token: str, settings: Settings) -> None:
    safe_user_id = sanitize_redis_value(str(user_id))
    safe_jti = sanitize_redis_value(jti)
    ttl = settings.refresh_token_expire_days * 24 * 60 * 60
    await redis.set(f"refresh:{safe_user_id}:{safe_jti}", hash_token(token), ex=ttl)


async def delete_refresh_token(redis: Redis, user_id: str, jti: str) -> None:
    await redis.delete(f"refresh:{sanitize_redis_value(user_id)}:{sanitize_redis_value(jti)}")


async def invalidate_all_user_sessions(redis: Redis, user_id: str) -> None:
    pattern = f"refresh:{sanitize_redis_value(user_id)}:*"
    async for key in redis.scan_iter(match=pattern):
        await redis.delete(key)


async def blacklist_access_token(redis: Redis, payload: dict[str, Any]) -> None:
    jti = sanitize_redis_value(str(payload["jti"]))
    expires_at = datetime.fromtimestamp(int(payload["exp"]), UTC)
    ttl = max(0, int((expires_at - utc_now()).total_seconds()))
    if ttl:
        await redis.set(f"blacklist:{jti}", "1", ex=ttl)


async def is_blacklisted(redis: Redis, jti: str) -> bool:
    safe_jti = sanitize_redis_value(jti)
    now = utc_now().timestamp()
    cached_until = _BLACKLIST_NEGATIVE_CACHE.get(safe_jti)
    if cached_until and cached_until > now:
        return False

    blacklisted = bool(await redis.exists(f"blacklist:{safe_jti}"))
    if blacklisted:
        _BLACKLIST_NEGATIVE_CACHE.pop(safe_jti, None)
        return True

    _BLACKLIST_NEGATIVE_CACHE[safe_jti] = now + _BLACKLIST_NEGATIVE_TTL_SECONDS
    if len(_BLACKLIST_NEGATIVE_CACHE) > 10_000:
        expired = [key for key, expires_at in _BLACKLIST_NEGATIVE_CACHE.items() if expires_at <= now]
        for key in expired:
            _BLACKLIST_NEGATIVE_CACHE.pop(key, None)
    return False


async def enforce_password_policy(db: AsyncSession, user: User, new_password: str) -> None:
    errors = validate_password_policy(new_password, user.name, user.email)
    recent_hashes = (
        await db.execute(
            select(PasswordHistory.password_hash)
            .where(PasswordHistory.user_id == user.id)
            .order_by(PasswordHistory.created_at.desc())
            .limit(3)
        )
    ).scalars()
    if any(verify_password(new_password, password_hash) for password_hash in recent_hashes):
        errors.append("Password cannot be the same as your last 3 passwords.")
    if errors:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": " ".join(errors)})


async def remember_password(db: AsyncSession, user: User, password_hash: str) -> None:
    db.add(PasswordHistory(user_id=user.id, password_hash=password_hash))
    stale_ids = (
        await db.execute(
            select(PasswordHistory.id)
            .where(PasswordHistory.user_id == user.id)
            .order_by(PasswordHistory.created_at.desc())
            .offset(3)
        )
    ).scalars().all()
    if stale_ids:
        await db.execute(delete(PasswordHistory).where(PasswordHistory.id.in_(stale_ids)))


async def get_current_user(
    request: Request,
    access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE),
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> User:
    if not access_token:
        raise HTTPException(status_code=401, detail={"code": "NOT_AUTHENTICATED", "message": "Session expired. Please log in again."})
    payload = decode_token(access_token, settings)
    if payload.get("typ") != "access":
        raise HTTPException(status_code=401, detail={"code": "INVALID_TOKEN", "message": "Session expired. Please log in again."})
    if await is_blacklisted(redis, str(payload["jti"])):
        raise HTTPException(status_code=401, detail={"code": "TOKEN_REVOKED", "message": "Session expired. Please log in again."})
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path != "/api/v1/auth/logout":
        if not x_csrf_token or x_csrf_token != payload.get("csrf"):
            raise HTTPException(status_code=403, detail={"code": "CSRF_INVALID", "message": "You don't have permission to do this."})
    user = await db.get(User, uuid.UUID(str(payload["sub"])))
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail={"code": "USER_INACTIVE", "message": "Session expired. Please log in again."})
    await apply_branch_context(request, db, user)
    request.state.rate_limit_user_id = str(user.id)
    request.state.rate_limit_actor_id = user.id
    request.state.rate_limit_actor_role = user.role.value
    return user


async def get_optional_current_user(
    request: Request,
    access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> User | None:
    if not access_token:
        return None
    try:
        payload = decode_token(access_token, settings)
        if payload.get("typ") != "access" or await is_blacklisted(redis, str(payload["jti"])):
            return None
        user = await db.get(User, uuid.UUID(str(payload["sub"])))
        if not user or not user.is_active:
            return None
        await apply_branch_context(request, db, user)
        request.state.rate_limit_user_id = str(user.id)
        request.state.rate_limit_actor_id = user.id
        request.state.rate_limit_actor_role = user.role.value
        return user
    except HTTPException:
        return None


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user_has_role(user, ADMIN_ROLES):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


async def require_staff(user: User = Depends(get_current_user)) -> User:
    if not user_is_staff(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


async def require_waiter(user: User = Depends(get_current_user)) -> User:
    if not user_is_service_staff(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


async def require_kitchen_staff(user: User = Depends(get_current_user)) -> User:
    if not user_is_kitchen_staff(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user



async def require_cafe_manager(user: User = Depends(get_current_user)) -> User:
    if not user_is_cafe_manager(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


CAFE_OWNER_ROLES = frozenset({UserRole.cafe_owner, UserRole.platform_admin})


async def require_cafe_owner(user: User = Depends(get_current_user)) -> User:
    # NOTE: this must be narrower than require_cafe_manager — branch_admin and
    # admin are cafe managers but NOT cafe owners, so do not reuse that check.
    if not user_has_role(user, CAFE_OWNER_ROLES):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


async def require_can_view_analytics(user: User = Depends(get_current_user)) -> User:
    if not user_has_role(user, ANALYTICS_ROLES):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    if user.role == UserRole.admin and not user.can_view_analytics:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Analytics access not granted. Ask the cafe owner to enable it."})
    return user


async def require_platform_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.platform_admin:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


async def require_customer(user: User = Depends(get_current_user)) -> User:
    if not user_is_customer(user):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    return user


def user_is_platform_admin(user: User) -> bool:
    return user.role == UserRole.platform_admin


def require_plan_feature(feature: str, base_dep=None):
    """Dependency factory: checks role (via base_dep) then plan tier for feature access.
    Platform admins always pass through regardless of tier."""
    _base = base_dep if base_dep is not None else get_current_user

    async def _dep(db: AsyncSession = Depends(get_db), user: User = Depends(_base)) -> User:
        from app.utils.plans import can_use_feature, sync_plan_status  # avoid circular at module load
        if user_is_platform_admin(user):
            return user
        tier = "trial"
        if user.cafe_id:
            cafe = await db.get(Cafe, user.cafe_id)
            if cafe:
                was_active = cafe.is_active
                sync_plan_status(cafe)
                if was_active != cafe.is_active:
                    await db.commit()
                if not cafe.is_active:
                    raise HTTPException(
                        status_code=402,
                        detail={
                            "code": "PLAN_REQUIRED",
                            "message": "Your cafe plan has expired. Please recharge to continue.",
                        },
                    )
                tier = cafe.plan_tier
        if not can_use_feature(tier, feature):
            raise HTTPException(
                status_code=402,
                detail={
                    "code": "PLAN_REQUIRED",
                    "message": "This feature is not available on your current plan. Please upgrade.",
                },
            )
        return user

    return _dep

