import json
import logging
import uuid
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.domain import AuditLog, AuditStatus, User

SENSITIVE_KEYS = {"password", "password_hash", "pan_number", "esewa_id", "khalti_public_key", "api_key", "secret"}
logger = logging.getLogger("swadlink.events")


def redact_sensitive(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: ("[REDACTED]" if key in SENSITIVE_KEYS else redact_sensitive(item)) for key, item in value.items()}
    if isinstance(value, list):
        return [redact_sensitive(item) for item in value]
    return value


def emit_structured_event(event: str, *, level: str = "info", **fields: Any) -> dict[str, Any]:
    payload = {"event": event, **redact_sensitive(fields)}
    log_method = getattr(logger, level.lower(), logger.info)
    log_method(json.dumps(payload, default=str, sort_keys=True))
    return payload


async def write_audit_log(
    db: AsyncSession,
    *,
    request: Request | None,
    action: str,
    status: AuditStatus,
    actor: User | None = None,
    actor_id: uuid.UUID | None = None,
    actor_role: str | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    old_value: dict | None = None,
    new_value: dict | None = None,
) -> None:
    client_ip = request.client.host if request and request.client else None
    user_agent_raw = request.headers.get("user-agent") if request else None
    user_agent = user_agent_raw[:255] if user_agent_raw else None
    log = AuditLog(
        actor_id=actor.id if actor else actor_id,
        actor_role=actor.role.value if actor else actor_role,
        actor_ip=client_ip,
        actor_user_agent=user_agent,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        old_value=redact_sensitive(old_value),
        new_value=redact_sensitive(new_value),
        status=status,
    )
    db.add(log)
    await db.flush()
