import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.domain import Notification, User
from app.schemas.notifications import NotificationResponse
from app.services.notifications import mark_read, visible_notification_filter, visible_notifications_query

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
async def list_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[Notification]:
    query = visible_notifications_query(user).limit(limit)
    if unread_only:
        query = query.where(Notification.read_at.is_(None))
    return (await db.execute(query)).scalars().all()


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
async def read_notification(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Notification:
    query = visible_notifications_query(user).where(Notification.id == notification_id)
    notification = (await db.execute(query)).scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Notification not found."})
    mark_read(notification)
    await db.commit()
    await db.refresh(notification)
    return notification


@router.post("/read-all")
async def read_all_notifications(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, int]:
    result = await db.execute(
        update(Notification)
        .where(visible_notification_filter(user), Notification.read_at.is_(None))
        .values(read_at=datetime.now(UTC))
    )
    await db.commit()
    return {"updated": int(result.rowcount or 0)}
