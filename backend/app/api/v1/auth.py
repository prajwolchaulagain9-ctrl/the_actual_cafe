import hmac
import json
import random
import string
import uuid
from datetime import UTC, datetime, timedelta
from secrets import token_urlsafe
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
import httpx
from redis.asyncio import Redis
from sqlalchemy import and_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    blacklist_access_token,
    clear_auth_cookies,
    create_access_token,
    create_csrf_token,
    create_refresh_token,
    decode_token,
    delete_refresh_token,
    get_current_user,
    hash_password,
    hash_token,
    invalidate_all_user_sessions,
    remember_password,
    set_auth_cookies,
    store_refresh_token,
    utc_now,
    verify_password,
)
from app.models.domain import AuditStatus, OtpCode, PasswordHistory, User, UserRole
from app.schemas.auth import (
    AuthMeResponse,
    AuthMessageResponse,
    CustomerRegisterRequest,
    ForgotPasswordRequest,
    LoginRequest,
    OAuthCompleteRequest,
    OtpSendRequest,
    OtpVerifyRequest,
    PasswordChangeRequest,
    PhoneUpdateRequest,
    PasswordSetRequest,
    ProfileUpdateRequest,
    ResetPasswordRequest,
    StaffLoginRequest,
    UserResponse,
    validate_password_policy,
)
from app.utils.audit import emit_structured_event, write_audit_log

router = APIRouter(prefix="/auth", tags=["auth"])
GENERIC_LOGIN_ERROR = "Invalid email or password."
PERMANENT_LOCK_UNTIL = datetime(9999, 12, 31, tzinfo=UTC)
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
OAUTH_TICKET_TTL_SECONDS = 90




def with_query_param(url: str, key: str, value: str) -> str:
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    query[key] = value
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


async def _record_failed_login(db: AsyncSession, redis: Redis, request: Request, user: User | None) -> None:
    if user:
        user.failed_login_attempts += 1
        failures_24h_key = f"login-failures-24h:{sanitize_redis_value(str(user.id))}"
        total_24h = await redis.incr(failures_24h_key)
        if total_24h == 1:
            await redis.expire(failures_24h_key, 24 * 60 * 60)
        if user.failed_login_attempts >= 10 or total_24h >= 10:
            user.locked_until = PERMANENT_LOCK_UNTIL
            await redis.set(f"account-lock:{sanitize_redis_value(str(user.id))}", "permanent", ex=24 * 60 * 60)
            await write_audit_log(db, request=request, action="auth.account_locked", status=AuditStatus.failure, actor_id=user.id)
        elif user.failed_login_attempts >= 5:
            user.locked_until = utc_now() + timedelta(minutes=15)
            await redis.set(
                f"account-lock:{sanitize_redis_value(str(user.id))}",
                user.locked_until.isoformat(),
                ex=15 * 60,
            )
            await write_audit_log(db, request=request, action="auth.account_locked", status=AuditStatus.failure, actor_id=user.id)
    emit_structured_event(
        "auth.login_failure",
        level="warning",
        email=user.email if user else None,
        actor_id=str(user.id) if user else None,
        actor_role=user.role.value if user else None,
        locked_until=user.locked_until.isoformat() if user and user.locked_until else None,
    )
    await write_audit_log(
        db,
        request=request,
        action="auth.login_failure",
        status=AuditStatus.failure,
        actor_id=user.id if user else None,
        actor_role=user.role.value if user else None,
    )


@router.post("/login", response_model=AuthMessageResponse)
@limiter.limit("10/15minutes")
async def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    all_rows = list((await db.execute(select(User).where(User.email == payload.email))).scalars().all())
    customer_intent = payload.intent == "customer"

    # Sort candidates by intent: when intent=customer prefer customer accounts first;
    # otherwise prefer non-customer accounts so an owner isn't accidentally downgraded.
    results = sorted(
        all_rows,
        key=lambda u: (u.role != UserRole.customer) if customer_intent else (u.role == UserRole.customer),
    )

    # Find an active user with matching password. With the unique constraint removed,
    # the same email can own multiple cafes — try each account until one matches.
    dummy_hash = "$2b$12$C6UzMDM.H6dfI/f/IKcEeOwrT9P9G9pQf/r1ANeL15Wl6Lw2QbZaa"
    user: User | None = None
    matched = False
    locked_known: User | None = None
    for candidate in results:
        if not candidate.is_active:
            continue
        if candidate.locked_until and candidate.locked_until > utc_now():
            locked_known = candidate
            continue
        if verify_password(payload.password, candidate.password_hash):
            user = candidate
            matched = True
            break

    if matched:
        pass  # user is set above
    elif user is None:
        # No match — waste time for timing safety, record failure on the best candidate
        verify_password(payload.password, dummy_hash)
        target = locked_known or (results[0] if results else None)
        await _record_failed_login(db, redis, request, target)
        await db.commit()
        if locked_known:
            recovery = "Reset your password to unlock it." if locked_known.role == UserRole.customer else "Contact your admin."
            if locked_known.locked_until and locked_known.locked_until.year == 9999:
                raise HTTPException(status_code=423, detail={"code": "ACCOUNT_LOCKED", "message": f"Account locked. {recovery}"})
            raise HTTPException(status_code=423, detail={"code": "ACCOUNT_LOCKED", "message": f"Account locked until {locked_known.locked_until.astimezone(UTC).isoformat()}. {recovery}"})
        raise HTTPException(status_code=401, detail={"code": "INVALID_CREDENTIALS", "message": GENERIC_LOGIN_ERROR})

    # Intent-based account resolution: when intent=customer and the matched account
    # is a non-customer (e.g. cafe_owner), find or create a customer account so the
    # same person can dine at other cafes as a regular customer.
    if customer_intent and user.role != UserRole.customer:
        existing_customer = next(
            (u for u in all_rows if u.role == UserRole.customer and u.is_active),
            None,
        )
        if existing_customer:
            user = existing_customer
        else:
            new_customer = User(
                name=user.name,
                email=user.email,
                role=UserRole.customer,
                password_hash=user.password_hash,
                is_active=True,
            )
            db.add(new_customer)
            await db.flush()
            await remember_password(db, new_customer, new_customer.password_hash)
            await write_audit_log(
                db, request=request,
                action="auth.customer_auto_created",
                status=AuditStatus.success,
                actor=new_customer,
            )
            user = new_customer

    # Cafe-scoped login: if cafe_id was provided, verify the user belongs to that cafe.
    # The password is already correct here, so a routing/role mismatch must NOT count
    # as a failed credential attempt (that would let a misconfigured client lock out a
    # user with the right password).
    if payload.cafe_id:
        if user.cafe_id != payload.cafe_id:
            raise HTTPException(
                status_code=403,
                detail={"code": "WRONG_CAFE", "message": "You do not belong to this cafe."},
            )
        if user.role == UserRole.customer:
            raise HTTPException(
                status_code=403,
                detail={"code": "WRONG_CAFE", "message": "Customers must use the regular login page."},
            )

    csrf_token = create_csrf_token()
    access_expire = settings.staff_access_token_expire_minutes if user.role != UserRole.customer else settings.access_token_expire_minutes
    access_token, _ = create_access_token(user, csrf_token, settings, expire_minutes=access_expire)
    refresh_token, refresh_jti = create_refresh_token(user, settings)
    await store_refresh_token(redis, user.id, refresh_jti, refresh_token, settings)

    previous_login = user.last_login_at
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = utc_now()
    emit_structured_event(
        "auth.login_success",
        email=user.email,
        actor_id=str(user.id),
        actor_role=user.role.value,
        cafe_id=str(user.cafe_id) if user.cafe_id else None,
    )
    await write_audit_log(
        db,
        request=request,
        action="auth.login_success",
        status=AuditStatus.success,
        actor=user,
        new_value={"last_login_at": user.last_login_at.isoformat(), "previous_login_at": previous_login.isoformat() if previous_login else None},
    )
    await db.commit()
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token, csrf_token=csrf_token, settings=settings, access_expire_minutes=access_expire)
    return AuthMessageResponse(message=f"Welcome back, {user.name}")


@router.post("/staff-login", response_model=AuthMessageResponse)
@limiter.limit("10/15minutes")
async def staff_login(
    request: Request,
    response: Response,
    payload: StaffLoginRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    user = await db.scalar(
        select(User).where(
            User.staff_id == payload.staff_id.upper(),
            User.cafe_id == payload.cafe_id,
            User.is_active.is_(True),
        )
    )
    dummy_hash = "$2b$12$C6UzMDM.H6dfI/f/IKcEeOwrT9P9G9pQf/r1ANeL15Wl6Lw2QbZaa"
    if user is None:
        verify_password(payload.password, dummy_hash)
        raise HTTPException(status_code=401, detail={"code": "INVALID_CREDENTIALS", "message": "Invalid staff ID or password."})

    if user.locked_until and user.locked_until > utc_now():
        raise HTTPException(status_code=423, detail={"code": "ACCOUNT_LOCKED", "message": "Account locked. Contact your admin."})

    if not verify_password(payload.password, user.password_hash):
        await _record_failed_login(db, redis, request, user)
        await db.commit()
        raise HTTPException(status_code=401, detail={"code": "INVALID_CREDENTIALS", "message": "Invalid staff ID or password."})

    csrf_token = create_csrf_token()
    access_token, _ = create_access_token(user, csrf_token, settings, expire_minutes=settings.staff_access_token_expire_minutes)
    refresh_token, refresh_jti = create_refresh_token(user, settings)
    await store_refresh_token(redis, user.id, refresh_jti, refresh_token, settings)

    previous_login = user.last_login_at
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = utc_now()
    await write_audit_log(
        db,
        request=request,
        action="auth.login_success",
        status=AuditStatus.success,
        actor=user,
        new_value={"last_login_at": user.last_login_at.isoformat(), "previous_login_at": previous_login.isoformat() if previous_login else None},
    )
    await db.commit()
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token, csrf_token=csrf_token, settings=settings, access_expire_minutes=settings.staff_access_token_expire_minutes)
    return AuthMessageResponse(message=f"Welcome, {user.name}")


@router.post("/register-customer", response_model=AuthMessageResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/hour")
async def register_customer(
    request: Request,
    response: Response,
    payload: CustomerRegisterRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    exists = (await db.execute(select(User).where(User.email == payload.email))).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "This Google email is already tied to a different account type. Use the customer login flow for table access, or apply the email-duplicate migration / contact support if this is an owner account."})

    errors = validate_password_policy(payload.password, payload.name, payload.email)
    if errors:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": " ".join(errors)})

    user = User(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        role=UserRole.customer,
        password_hash=hash_password(payload.password),
        is_active=True,
        last_login_at=utc_now(),
    )
    db.add(user)
    await db.flush()

    # Note: the per-cafe Customer CRM row is created lazily on the customer's
    # first paid order (see pay_order), since a global customer account is not
    # tied to any single cafe at registration time.
    await remember_password(db, user, user.password_hash)
    await write_audit_log(db, request=request, action="auth.customer_registered", status=AuditStatus.success, actor=user)

    csrf_token = create_csrf_token()
    access_token, _ = create_access_token(user, csrf_token, settings)
    refresh_token, refresh_jti = create_refresh_token(user, settings)
    await store_refresh_token(redis, user.id, refresh_jti, refresh_token, settings)
    await db.commit()
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token, csrf_token=csrf_token, settings=settings)
    return AuthMessageResponse(message=f"Welcome, {user.name}")


@router.get("/google/start")
async def google_oauth_start(
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
    intent: str | None = None,
    next: str | None = None,
) -> RedirectResponse:
    """Start the Google OAuth flow.

    Pass ``?intent=customer`` when triggered from the customer-facing login page
    so the callback knows to resolve (or create) a customer-role account even if
    the same email is also a cafe owner.  Without the parameter the callback
    prefers a staff/owner account.
    """
    if not settings.google_oauth_enabled:
        raise HTTPException(status_code=503, detail={"code": "OAUTH_NOT_CONFIGURED", "message": "Google sign-in is not configured yet."})

    state = token_urlsafe(32)
    # Store the intent alongside the state so the callback can read it after
    # Google redirects back (Google only echoes our `state` param, not extras).
    safe_next = next if next and next.startswith('/') else ''
    state_payload = json.dumps({"intent": intent or "", "next": safe_next})
    await redis.set(f"oauth-state:google:{sanitize_redis_value(state)}", state_payload, ex=10 * 60)
    params = {
        "client_id": settings.google_oauth_client_id,
        "redirect_uri": settings.google_oauth_redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "select_account",
        "state": state,
    }
    return RedirectResponse(f"{GOOGLE_AUTH_URL}?{urlencode(params)}")


@router.get("/google/callback")
async def google_oauth_callback(
    code: str,
    state: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> RedirectResponse:
    if not settings.google_oauth_enabled:
        raise HTTPException(status_code=503, detail={"code": "OAUTH_NOT_CONFIGURED", "message": "Google sign-in is not configured yet."})

    state_key = f"oauth-state:google:{sanitize_redis_value(state)}"
    state_raw = await redis.get(state_key)
    if not state_raw:
        raise HTTPException(status_code=401, detail={"code": "OAUTH_FAILED", "message": "Google sign-in failed. Please try again."})
    await redis.delete(state_key)

    # Decode the intent stored at start time.  Legacy state entries may just be
    # the string "1" (before this change), so handle both gracefully.
    try:
        state_payload = json.loads(state_raw)
        intent = str(state_payload.get("intent") or "")
        next_path = str(state_payload.get("next") or "")
    except (ValueError, TypeError):
        intent = ""
        next_path = ""
    customer_intent = intent == "customer"

    async with httpx.AsyncClient(timeout=10) as client:
        token_response = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": settings.google_oauth_client_id,
                "client_secret": settings.google_oauth_client_secret,
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": settings.google_oauth_redirect_uri,
            },
        )
        if token_response.status_code >= 400:
            raise HTTPException(status_code=401, detail={"code": "OAUTH_FAILED", "message": "Google sign-in failed. Please try again."})
        access_token = token_response.json().get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail={"code": "OAUTH_FAILED", "message": "Google sign-in failed. Please try again."})

        profile_response = await client.get(GOOGLE_USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"})
        if profile_response.status_code >= 400:
            raise HTTPException(status_code=401, detail={"code": "OAUTH_FAILED", "message": "Google sign-in failed. Please try again."})
        profile = profile_response.json()

    if not profile.get("email") or not profile.get("email_verified"):
        raise HTTPException(status_code=401, detail={"code": "OAUTH_EMAIL_UNVERIFIED", "message": "Google account email must be verified."})

    email = str(profile["email"]).strip().lower()
    name = str(profile.get("name") or email.split("@", 1)[0])

    # Fetch ALL rows for this email — the same email can appear as both a
    # cafe_owner account and a customer account (the DB unique constraint was
    # intentionally removed to support this).
    all_users: list[User] = list(
        (await db.execute(select(User).where(User.email == email))).scalars().all()
    )
    active_users = [u for u in all_users if u.is_active]

    if customer_intent:
        # Customer login path: prefer the customer-role account; if one doesn't
        # exist yet, create it — even if the email already has a staff/owner row.
        user = next((u for u in active_users if u.role == UserRole.customer), None)
        if user is None:
            # Check if there's an inactive customer account (edge case)
            inactive_customer = next((u for u in all_users if u.role == UserRole.customer), None)
            if inactive_customer:
                raise HTTPException(status_code=401, detail={"code": "USER_INACTIVE", "message": "Your customer account is inactive."})
            # Create a fresh customer account for this Google identity.
            user = User(
                name=name[:100],
                email=email,
                role=UserRole.customer,
                password_hash=hash_password(token_urlsafe(32)),
                is_active=True,
            )
            db.add(user)
            created_user = False
            try:
                await db.flush()
                created_user = True
            except IntegrityError:
                await db.rollback()
                user = await db.scalar(
                    select(User).where(
                        User.email == email,
                        User.is_active.is_(True),
                        User.role == UserRole.customer,
                    )
                )
                if user is None:
                    raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "This Google email is already tied to a different account type. Use the customer login flow for table access, or apply the email-duplicate migration / contact support if this is an owner account."})
            if created_user:
                await remember_password(db, user, user.password_hash)
                await write_audit_log(db, request=request, action="auth.customer_oauth_registered", status=AuditStatus.success, actor=user)
            else:
                await write_audit_log(db, request=request, action="auth.oauth_login_success", status=AuditStatus.success, actor=user)
        else:
            await write_audit_log(db, request=request, action="auth.oauth_login_success", status=AuditStatus.success, actor=user)
    else:
        # Staff / owner login path: prefer a non-customer account so that a cafe
        # owner who also has a customer row isn't accidentally downgraded.
        staff_user = next((u for u in active_users if u.role != UserRole.customer), None)
        if staff_user:
            user = staff_user
            await write_audit_log(db, request=request, action="auth.oauth_login_success", status=AuditStatus.success, actor=user)
        elif active_users:
            # Only a customer account exists — sign them in as customer.
            user = active_users[0]
            await write_audit_log(db, request=request, action="auth.oauth_login_success", status=AuditStatus.success, actor=user)
        elif all_users:
            # All matching accounts are inactive.
            raise HTTPException(status_code=401, detail={"code": "USER_INACTIVE", "message": "Session expired. Please log in again."})
        else:
            # Brand-new Google user — create a customer account.
            user = User(
                name=name[:100],
                email=email,
                role=UserRole.customer,
                password_hash=hash_password(token_urlsafe(32)),
                is_active=True,
            )
            db.add(user)
            created_user = False
            try:
                await db.flush()
                created_user = True
            except IntegrityError:
                await db.rollback()
                user = await db.scalar(
                    select(User).where(
                        User.email == email,
                        User.is_active.is_(True),
                        User.role == UserRole.customer,
                    )
                )
                if user is None:
                    raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "This Google email is already tied to a different account type. Use the customer login flow for table access, or apply the email-duplicate migration / contact support if this is an owner account."})
            if created_user:
                await remember_password(db, user, user.password_hash)
                await write_audit_log(db, request=request, action="auth.customer_oauth_registered", status=AuditStatus.success, actor=user)
            else:
                await write_audit_log(db, request=request, action="auth.oauth_login_success", status=AuditStatus.success, actor=user)

    # Issue tokens with the correct role expiry.
    expire_minutes = (
        settings.staff_access_token_expire_minutes
        if user.role != UserRole.customer
        else settings.access_token_expire_minutes
    )
    csrf_token = create_csrf_token()
    app_access_token, _ = create_access_token(user, csrf_token, settings, expire_minutes=expire_minutes)
    refresh_token, refresh_jti = create_refresh_token(user, settings)
    await store_refresh_token(redis, user.id, refresh_jti, refresh_token, settings)
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = utc_now()
    await db.commit()

    ticket = token_urlsafe(48)
    ticket_key = f"oauth-ticket:google:{sanitize_redis_value(ticket)}"
    await redis.set(
        ticket_key,
        json.dumps(
            {
                "access_token": app_access_token,
                "refresh_token": refresh_token,
                "csrf_token": csrf_token,
            }
        ),
        ex=OAUTH_TICKET_TTL_SECONDS,
    )

    response = RedirectResponse(with_query_param(with_query_param(settings.frontend_auth_redirect_url, "ticket", ticket), "next", next_path) if next_path else with_query_param(settings.frontend_auth_redirect_url, "ticket", ticket))
    set_auth_cookies(response, access_token=app_access_token, refresh_token=refresh_token, csrf_token=csrf_token, settings=settings, access_expire_minutes=expire_minutes)
    return response


@router.post("/oauth/complete", response_model=AuthMessageResponse)
@limiter.limit("20/hour")
async def complete_oauth_sign_in(
    request: Request,
    response: Response,
    payload: OAuthCompleteRequest,
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    ticket_key = f"oauth-ticket:google:{sanitize_redis_value(payload.ticket)}"
    ticket_payload = await redis.get(ticket_key)
    if not ticket_payload:
        raise HTTPException(status_code=401, detail={"code": "OAUTH_SESSION_EXPIRED", "message": "Google sign-in expired. Please try again."})
    await redis.delete(ticket_key)

    try:
        tokens = json.loads(ticket_payload)
        access_token = str(tokens["access_token"])
        refresh_token = str(tokens["refresh_token"])
        csrf_token = str(tokens["csrf_token"])
    except (KeyError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail={"code": "OAUTH_SESSION_INVALID", "message": "Google sign-in failed. Please try again."}) from exc

    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token, csrf_token=csrf_token, settings=settings)
    return AuthMessageResponse(message="Google sign-in completed.")


@router.post("/refresh", response_model=AuthMessageResponse)
@limiter.limit("60/hour")
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    refresh_token = request.cookies.get(REFRESH_COOKIE)
    if not refresh_token:
        raise HTTPException(status_code=401, detail={"code": "NOT_AUTHENTICATED", "message": "Session expired. Please log in again."})
    payload = decode_token(refresh_token, settings)
    if payload.get("typ") != "refresh":
        raise HTTPException(status_code=401, detail={"code": "INVALID_TOKEN", "message": "Session expired. Please log in again."})

    user_id = str(payload["sub"])
    old_jti = str(payload["jti"])
    key = f"refresh:{sanitize_redis_value(user_id)}:{sanitize_redis_value(old_jti)}"
    stored_hash = await redis.get(key)
    if not stored_hash:
        # Token already rotated by concurrent request — don't invalidate all sessions
        clear_auth_cookies(response, settings)
        raise HTTPException(status_code=401, detail={"code": "TOKEN_ROTATED", "message": "Token already refreshed. Please retry."})
    if stored_hash != hash_token(refresh_token):
        await invalidate_all_user_sessions(redis, user_id)
        clear_auth_cookies(response, settings)
        raise HTTPException(status_code=401, detail={"code": "INVALID_TOKEN", "message": "Session expired. Please log in again."})

    user = await db.get(User, uuid.UUID(user_id))
    if not user or not user.is_active:
        clear_auth_cookies(response, settings)
        raise HTTPException(status_code=401, detail={"code": "USER_INACTIVE", "message": "Session expired. Please log in again."})

    await delete_refresh_token(redis, user_id, old_jti)
    csrf_token = create_csrf_token()
    access_token, _ = create_access_token(user, csrf_token, settings)
    new_refresh_token, new_refresh_jti = create_refresh_token(user, settings)
    await store_refresh_token(redis, user.id, new_refresh_jti, new_refresh_token, settings)
    await write_audit_log(db, request=request, action="auth.token_refresh", status=AuditStatus.success, actor=user)
    await db.commit()
    set_auth_cookies(response, access_token=access_token, refresh_token=new_refresh_token, csrf_token=csrf_token, settings=settings)
    return AuthMessageResponse(message="Session refreshed.")


@router.post("/logout", response_model=AuthMessageResponse)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> AuthMessageResponse:
    access_token = request.cookies.get(ACCESS_COOKIE)
    refresh_token = request.cookies.get(REFRESH_COOKIE)
    actor: User | None = None
    if access_token:
        access_payload = decode_token(access_token, settings)
        await blacklist_access_token(redis, access_payload)
        actor = await db.get(User, uuid.UUID(str(access_payload["sub"])))
    if refresh_token:
        refresh_payload = decode_token(refresh_token, settings)
        await delete_refresh_token(redis, str(refresh_payload["sub"]), str(refresh_payload["jti"]))
    clear_auth_cookies(response, settings)
    await write_audit_log(db, request=request, action="auth.logout", status=AuditStatus.success, actor=actor)
    await db.commit()
    return AuthMessageResponse(message="Logged out.")


@router.get("/me", response_model=AuthMeResponse)
async def me(current_user: User = Depends(get_current_user)) -> AuthMeResponse:
    return AuthMeResponse(user=UserResponse.model_validate(current_user))


@router.patch("/me/phone", response_model=AuthMeResponse)
async def update_my_phone(
    request: Request,
    payload: PhoneUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AuthMeResponse:
    if current_user.role != UserRole.customer:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Only customers can update this profile field."})
    current_user.phone = payload.phone
    await write_audit_log(db, request=request, action="auth.phone_updated", status=AuditStatus.success, actor=current_user)
    await db.commit()
    await db.refresh(current_user)
    return AuthMeResponse(user=UserResponse.model_validate(current_user))


@router.patch("/me/profile", response_model=AuthMeResponse)
async def update_my_profile(
    request: Request,
    payload: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AuthMeResponse:
    if current_user.role != UserRole.customer:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Only customers can update this profile field."})
    if payload.phone:
        current_user.phone = payload.phone
    if payload.name:
        current_user.name = payload.name
    await write_audit_log(db, request=request, action="auth.profile_updated", status=AuditStatus.success, actor=current_user)
    await db.commit()
    await db.refresh(current_user)
    return AuthMeResponse(user=UserResponse.model_validate(current_user))


@router.get("/me/socket-token")
async def socket_token(
    access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Return the current access token for Socket.IO authentication.

    The token is httpOnly and can't be read by JavaScript directly.
    This endpoint lets the frontend fetch it through the same-origin proxy
    so it can be passed in the socket auth option, which works across domains.
    """
    return {"token": access_token}


@router.post("/change-password", response_model=AuthMessageResponse)
async def change_password(
    request: Request,
    payload: PasswordChangeRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    current_user: User = Depends(get_current_user),
) -> AuthMessageResponse:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=401, detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."})
    from app.core.security import enforce_password_policy

    await enforce_password_policy(db, current_user, payload.new_password)
    new_hash = hash_password(payload.new_password)
    current_user.password_hash = new_hash
    current_user.password_changed_at = utc_now()
    await remember_password(db, current_user, new_hash)
    await invalidate_all_user_sessions(redis, str(current_user.id))
    await write_audit_log(db, request=request, action="auth.password_changed", status=AuditStatus.success, actor=current_user)
    await db.commit()
    return AuthMessageResponse(message="Password changed. Other sessions have been logged out.")


@router.post("/setup-password", response_model=AuthMessageResponse)
async def setup_password(
    request: Request,
    payload: PasswordSetRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> AuthMessageResponse:
    redis_key = f"setup-token:{sanitize_redis_value(hash_token(payload.token))}"
    user_id = await redis.get(redis_key)
    if not user_id:
        raise HTTPException(status_code=401, detail={"code": "INVALID_TOKEN", "message": "Session expired. Please log in again."})
    user = await db.get(User, uuid.UUID(user_id))
    if not user:
        await redis.delete(redis_key)
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    from app.core.security import enforce_password_policy

    await enforce_password_policy(db, user, payload.new_password)
    new_hash = hash_password(payload.new_password)
    user.password_hash = new_hash
    user.password_changed_at = utc_now()
    await remember_password(db, user, new_hash)
    await redis.delete(redis_key)
    await write_audit_log(db, request=request, action="auth.setup_token_used", status=AuditStatus.success, actor=user)
    await db.commit()
    return AuthMessageResponse(message="Password setup complete. Please log in.")


# ─── OTP (email verify + forgot/reset password) ──────────────────────────────

from app.services.email import send_otp_email as _send_otp_email  # noqa: E402


def _generate_otp(length: int = 6) -> str:
    """Cryptographically random 6-digit numeric code via SystemRandom."""
    return "".join(random.SystemRandom().choices(string.digits, k=length))


async def _expire_previous_otps(db: AsyncSession, email: str, purpose: str) -> None:
    """Mark any outstanding unused OTPs as used so only the latest code works."""
    rows = (
        await db.execute(
            select(OtpCode).where(
                and_(OtpCode.email == email, OtpCode.purpose == purpose, OtpCode.used.is_(False))
            )
        )
    ).scalars().all()
    for row in rows:
        row.used = True


@router.post("/otp/send", response_model=AuthMessageResponse)
@limiter.limit("5/minute")
async def send_otp(
    request: Request,
    payload: OtpSendRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthMessageResponse:
    """Send a 6-digit OTP. For password_reset, silently skips unknown emails."""
    email = payload.email.lower().strip()
    if payload.purpose == "password_reset":
        user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if not user:
            return AuthMessageResponse(message="If that email exists, a code has been sent.")
    await _expire_previous_otps(db, email, payload.purpose)
    code = _generate_otp()
    db.add(OtpCode(email=email, code=code, purpose=payload.purpose, expires_at=utc_now() + timedelta(minutes=10)))
    await db.commit()
    sent = await _send_otp_email(email, code, payload.purpose)
    if not sent:
        raise HTTPException(status_code=503, detail={"code": "EMAIL_UNAVAILABLE", "message": "Could not send email. Please try again shortly."})
    return AuthMessageResponse(message="A verification code has been sent to your email.")


@router.post("/otp/verify", response_model=AuthMessageResponse)
@limiter.limit("10/minute")
async def verify_otp(
    request: Request,
    payload: OtpVerifyRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthMessageResponse:
    """Verify an OTP and mark it used. Frontend uses this for email verification."""
    email = payload.email.lower().strip()
    otp = (
        await db.execute(
            select(OtpCode).where(
                and_(
                    OtpCode.email == email,
                    OtpCode.purpose == payload.purpose,
                    OtpCode.used.is_(False),
                    OtpCode.expires_at > utc_now(),
                )
            ).order_by(OtpCode.created_at.desc()).limit(1)
        )
    ).scalar_one_or_none()
    if not otp or not hmac.compare_digest(str(otp.code), str(payload.code)):
        raise HTTPException(status_code=400, detail={"code": "INVALID_OTP", "message": "Invalid or expired code."})
    otp.used = True
    await db.commit()
    return AuthMessageResponse(message="Code verified successfully.")


@router.post("/forgot-password", response_model=AuthMessageResponse)
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthMessageResponse:
    """Send password-reset OTP. Always returns the same message to prevent user enumeration."""
    email = payload.email.lower().strip()
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user:
        await _expire_previous_otps(db, email, "password_reset")
        code = _generate_otp()
        db.add(OtpCode(email=email, code=code, purpose="password_reset", expires_at=utc_now() + timedelta(minutes=10)))
        await db.commit()
        sent = await _send_otp_email(email, code, "password_reset")
        if not sent:
            raise HTTPException(status_code=503, detail={"code": "EMAIL_UNAVAILABLE", "message": "Could not send email. Please check SMTP settings and try again."})
    return AuthMessageResponse(message="If that email exists, a reset code has been sent.")


@router.post("/reset-password", response_model=AuthMessageResponse)
@limiter.limit("10/minute")
async def reset_password_otp(
    request: Request,
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> AuthMessageResponse:
    """Verify the password-reset OTP and set a new password atomically."""
    email = payload.email.lower().strip()
    otp = (
        await db.execute(
            select(OtpCode).where(
                and_(
                    OtpCode.email == email,
                    OtpCode.purpose == "password_reset",
                    OtpCode.used.is_(False),
                    OtpCode.expires_at > utc_now(),
                )
            ).order_by(OtpCode.created_at.desc()).limit(1)
        )
    ).scalar_one_or_none()
    if not otp or not hmac.compare_digest(str(otp.code), str(payload.code)):
        raise HTTPException(status_code=400, detail={"code": "INVALID_OTP", "message": "Invalid or expired reset code."})
    user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Account not found."})
    await enforce_password_policy(db, user, payload.new_password)
    new_hash = hash_password(payload.new_password)
    user.password_hash = new_hash
    user.password_changed_at = utc_now()
    # A successful reset must also clear any lockout, otherwise a locked-out user
    # (especially a customer, who has no admin to call) stays locked forever.
    user.failed_login_attempts = 0
    user.locked_until = None
    await redis.delete(f"account-lock:{sanitize_redis_value(str(user.id))}")
    await redis.delete(f"login-failures-24h:{sanitize_redis_value(str(user.id))}")
    await remember_password(db, user, new_hash)
    otp.used = True
    await write_audit_log(db, request=request, action="auth.password_reset_otp", status=AuditStatus.success, actor=user)
    await db.commit()
    return AuthMessageResponse(message="Password reset successfully. Please log in.")

