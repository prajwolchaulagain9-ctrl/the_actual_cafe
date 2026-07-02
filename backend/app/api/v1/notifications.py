import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.domain import Notification, User
from app.schemas.notifications import NotificationResponse
from app.socket.server import sio
from app.services.notifications import mark_acknowledged, mark_delivered, mark_escalated, mark_read, notification_payload, room_for_role, visible_notification_filter, visible_notifications_query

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
        query = query.where(Notification.acknowledged_at.is_(None))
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

@router.patch("/{notification_id}/delivered", response_model=NotificationResponse)
async def delivered_notification(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Notification:
    """Mark that a staff client displayed the notification; acknowledgement is still required."""
    query = visible_notifications_query(user).where(Notification.id == notification_id)
    notification = (await db.execute(query)).scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Notification not found."})
    mark_delivered(notification)
    await db.commit()
    await db.refresh(notification)
    return notification

@router.patch("/{notification_id}/acknowledge", response_model=NotificationResponse)
async def acknowledge_notification(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Notification:
    """Staff explicitly acknowledges a notification (PENDING → ACKNOWLEDGED lifecycle)."""
    query = visible_notifications_query(user).where(Notification.id == notification_id)
    notification = (await db.execute(query)).scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Notification not found."})
    mark_acknowledged(notification)
    await db.commit()
    await db.refresh(notification)
    payload = notification_payload(notification)
    if notification.recipient_role:
        await sio.emit("notification:acknowledged", payload, room=room_for_role(notification.recipient_role))
    return notification


@router.patch("/{notification_id}/escalate", response_model=NotificationResponse)
async def escalate_notification(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Notification:
    """Mark a notification as escalated (called by frontend after 20s without acknowledgement)."""
    query = visible_notifications_query(user).where(Notification.id == notification_id)
    notification = (await db.execute(query)).scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Notification not found."})
    if not notification.acknowledged_at:
        mark_escalated(notification)
    await db.commit()
    await db.refresh(notification)
    payload = notification_payload(notification)
    if notification.recipient_role:
        await sio.emit("notification:new", payload, room=room_for_role(notification.recipient_role))
    await sio.emit("notification:escalated", payload, room="admin")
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


