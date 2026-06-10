from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import ensure_user_can_access_cafe, require_admin, user_is_platform_admin
from app.models.domain import AuditLog, AuditStatus, User
from app.schemas.admin import AuditLogResponse

router = APIRouter(prefix="/audit-logs", tags=["audit-logs"])


@router.get("", response_model=list[AuditLogResponse])
async def list_audit_logs(
    cafe_id: uuid.UUID | None = None,
    action: str | None = Query(default=None, max_length=100),
    status: AuditStatus | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_admin),
) -> list[AuditLog]:
    query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)
    if cafe_id:
        ensure_user_can_access_cafe(user, cafe_id)
        query = query.where(AuditLog.cafe_id == cafe_id)
    elif not user_is_platform_admin(user):
        query = query.where(AuditLog.cafe_id == user.cafe_id)
    if action:
        query = query.where(AuditLog.action == action)
    if status:
        query = query.where(AuditLog.status == status)
    if date_from:
        query = query.where(AuditLog.created_at >= date_from)
    if date_to:
        query = query.where(AuditLog.created_at <= date_to)
    return (await db.execute(query)).scalars().all()
