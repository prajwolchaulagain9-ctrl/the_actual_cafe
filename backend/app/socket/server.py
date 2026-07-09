import time
import uuid
from collections import defaultdict, deque
from http.cookies import SimpleCookie
from typing import Any

import socketio
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.core.security import ACCESS_COOKIE, ADMIN_ROLES, CAFE_STAFF_ROLES, KITCHEN_ROLES as USER_KITCHEN_ROLES, SERVICE_ROLES, decode_token, user_has_role, user_is_customer
from app.models.domain import AuditStatus, Table, User, UserRole
from app.utils.audit import write_audit_log

settings = get_settings()
sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins=settings.allowed_origins,
    cors_credentials=True,
)

connection_events: dict[str, deque[float]] = defaultdict(deque)


class JoinRoomPayload(BaseModel):
    room: str = Field(max_length=80)


class WaiterCallPayload(BaseModel):
    qr_token: str = Field(pattern=r"^[A-Fa-f0-9]{32}$")
    customer_session_id: str = Field(max_length=128, pattern=r"^[A-Za-z0-9:-]+$")


GLOBAL_SOCKET_ROOMS = {"admin", "kitchen", "waiters"}
KITCHEN_ROOM_ROLES = {role.value for role in USER_KITCHEN_ROLES}
WAITER_ROOM_ROLES = {role.value for role in (SERVICE_ROLES - {UserRole.cashier})}
SOCKET_USER_ROLES = CAFE_STAFF_ROLES | {UserRole.platform_admin, UserRole.customer}


def check_event_rate(sid: str) -> bool:
    now = time.monotonic()
    bucket = connection_events[sid]
    while bucket and now - bucket[0] > 1:
        bucket.popleft()
    if len(bucket) >= 10:
        return False
    bucket.append(now)
    return True


async def audit_socket_failure(action: str, sid: str, data: Any = None) -> None:
    async with AsyncSessionLocal() as db:
        await write_audit_log(
            db,
            request=None,
            action=action,
            status=AuditStatus.failure,
            resource_type="socket",
            resource_id=sid,
            new_value={"payload": data} if isinstance(data, dict) else None,
        )
        await db.commit()


def _extract_cookie_from_environ(environ: dict, name: str) -> str | None:
    """Extract a cookie value from the ASGI scope headers (WebSocket upgrade request)."""
    headers: list[tuple[bytes, bytes]] = environ.get("headers", [])
    for header_name, header_value in headers:
        if header_name.lower() == b"cookie":
            cookie: SimpleCookie = SimpleCookie()
            try:
                cookie.load(header_value.decode("utf-8", errors="ignore"))
            except Exception:
                return None
            morsel = cookie.get(name)
            return morsel.value if morsel else None
    return None


@sio.event
async def connect(sid: str, environ: dict, auth: dict | None) -> bool:
    auth = auth or {}
    # Prefer explicit token in auth dict; fall back to httpOnly cookie from headers
    token = auth.get("token") or _extract_cookie_from_environ(environ, ACCESS_COOKIE)
    qr_token = auth.get("qr_token")
    async with AsyncSessionLocal() as db:
        if token:
            try:
                payload = decode_token(token, settings)
                if payload.get("typ") != "access":
                    return False
                user = await db.get(User, uuid.UUID(str(payload["sub"])))
                if not user or not user_has_role(user, SOCKET_USER_ROLES):
                    return False
                if user_is_customer(user):
                    await sio.save_session(sid, {"kind": "customer_user", "user_id": str(user.id), "role": user.role.value})
                    await sio.enter_room(sid, f"customer:{user.id}")
                    return True
                await sio.save_session(sid, {"kind": "staff", "user_id": str(user.id), "role": user.role.value})
                if user_has_role(user, ADMIN_ROLES):
                    await sio.enter_room(sid, "admin")
                if user_has_role(user, USER_KITCHEN_ROLES):
                    await sio.enter_room(sid, "kitchen")
                if user_has_role(user, SERVICE_ROLES - {UserRole.cashier}):
                    await sio.enter_room(sid, "waiters")
                    # Personal room so backend can send direct order assignments
                    await sio.enter_room(sid, f"waiter:{user.id}")
                return True
            except Exception:
                await audit_socket_failure("suspicious_activity.detected", sid)
                return False
        if qr_token:
            table = (await db.execute(select(Table).where(Table.qr_token == qr_token))).scalar_one_or_none()
            if not table:
                return False
            guest_session_id = auth.get("guest_session_id")
            await sio.save_session(sid, {"kind": "customer", "qr_token": qr_token, "guest_session_id": guest_session_id})
            await sio.enter_room(sid, f"table_{qr_token}")
            if guest_session_id:
                await sio.enter_room(sid, f"guest:{guest_session_id}")
            return True
    return False


@sio.event
async def disconnect(sid: str) -> None:
    connection_events.pop(sid, None)


@sio.event
async def join_room(sid: str, data: dict) -> None:
    if not check_event_rate(sid):
        await sio.disconnect(sid)
        return
    try:
        payload = JoinRoomPayload.model_validate(data)
    except ValidationError:
        await audit_socket_failure("suspicious_activity.detected", sid, data)
        return
    session = await sio.get_session(sid)
    if session.get("kind") == "customer":
        allowed = f"table_{session['qr_token']}"
        if payload.room != allowed:
            await audit_socket_failure("suspicious_activity.detected", sid, data)
            return
        await sio.enter_room(sid, allowed)
        return
    if payload.room in GLOBAL_SOCKET_ROOMS:
        if payload.room == "admin" and session.get("role") not in {"admin", "platform_admin"}:
            await audit_socket_failure("suspicious_activity.detected", sid, data)
            return
        if payload.room == "kitchen" and session.get("role") not in KITCHEN_ROOM_ROLES:
            await audit_socket_failure("suspicious_activity.detected", sid, data)
            return
        if payload.room == "waiters" and session.get("role") not in WAITER_ROOM_ROLES:
            await audit_socket_failure("suspicious_activity.detected", sid, data)
            return
        await sio.enter_room(sid, payload.room)


@sio.event
async def waiter_call(sid: str, data: dict) -> None:
    if not check_event_rate(sid):
        await sio.disconnect(sid)
        return
    try:
        payload = WaiterCallPayload.model_validate(data)
    except ValidationError:
        await audit_socket_failure("suspicious_activity.detected", sid, data)
        return
    session = await sio.get_session(sid)
    if session.get("kind") != "customer" or session.get("qr_token") != payload.qr_token:
        await audit_socket_failure("suspicious_activity.detected", sid, data)
        return
    async with AsyncSessionLocal() as db:
        table = (await db.execute(select(Table).where(Table.qr_token == payload.qr_token))).scalar_one_or_none()
        if not table:
            await audit_socket_failure("suspicious_activity.detected", sid, data)
            return
        await sio.emit("waiter:call", payload.model_dump(), room="waiters")


socket_app = socketio.ASGIApp(sio)
