import uuid
from datetime import UTC, datetime

from sqlalchemy import Select, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.domain import Notification, NotificationRecipientRole, NotificationStatus, Order, User, UserRole


def room_for_role(role: NotificationRecipientRole) -> str:
    if role == NotificationRecipientRole.kitchen_staff:
        return "kitchen"
    if role == NotificationRecipientRole.waiter:
        return "waiters"
    return "customers"


def customer_room(user_id: uuid.UUID) -> str:
    return f"customer:{user_id}"


def guest_room(guest_session_id: str) -> str:
    return f"guest:{guest_session_id}"


def table_room(qr_token: str) -> str:
    return f"table_{qr_token}"


def notification_payload(notification: Notification) -> dict:
    return {
        "id": str(notification.id),
        "order_id": str(notification.order_id) if notification.order_id else None,
        "recipient_role": notification.recipient_role.value if notification.recipient_role else None,
        "recipient_user_id": str(notification.recipient_user_id) if notification.recipient_user_id else None,
        "guest_session_id": notification.guest_session_id,
        "event_type": notification.event_type,
        "title": notification.title,
        "message": notification.message,
        "status": notification.status.value if notification.status else NotificationStatus.pending.value,
        "read_at": notification.read_at.isoformat() if notification.read_at else None,
        "delivered_at": notification.delivered_at.isoformat() if notification.delivered_at else None,
        "acknowledged_at": notification.acknowledged_at.isoformat() if notification.acknowledged_at else None,
        "escalated": notification.escalated,
        "delivery_attempts": notification.delivery_attempts,
        "last_delivery_attempt_at": notification.last_delivery_attempt_at.isoformat() if notification.last_delivery_attempt_at else None,
        "created_at": notification.created_at.isoformat() if notification.created_at else None,
    }


async def create_notification(
    db: AsyncSession,
    *,
    event_type: str,
    title: str,
    message: str,
    order_id: uuid.UUID | None = None,
    recipient_role: NotificationRecipientRole | None = None,
    recipient_user_id: uuid.UUID | None = None,
    guest_session_id: str | None = None,
) -> Notification:
    notification = Notification(
        order_id=order_id,
        recipient_role=recipient_role,
        recipient_user_id=recipient_user_id,
        guest_session_id=guest_session_id,
        event_type=event_type,
        title=title,
        message=message,
    )
    db.add(notification)
    await db.flush()
    return notification


def visible_notifications_query(user: User) -> Select[tuple[Notification]]:
    query = select(Notification).order_by(Notification.created_at.desc())
    if user.role in {UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner}:
        return query
    if user.role in {UserRole.waiter, UserRole.staff, UserRole.cashier}:
        return query.where(Notification.recipient_role == NotificationRecipientRole.waiter)
    if user.role == UserRole.kitchen_staff:
        return query.where(Notification.recipient_role == NotificationRecipientRole.kitchen_staff)
    if user.role == UserRole.customer:
        return query.where(Notification.recipient_user_id == user.id)
    return query.where(Notification.id.is_(None))


def visible_notification_filter(user: User):
    if user.role in {UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner}:
        return True
    if user.role in {UserRole.waiter, UserRole.staff, UserRole.cashier}:
        return Notification.recipient_role == NotificationRecipientRole.waiter
    if user.role == UserRole.kitchen_staff:
        return Notification.recipient_role == NotificationRecipientRole.kitchen_staff
    if user.role == UserRole.customer:
        return Notification.recipient_user_id == user.id
    return Notification.id.is_(None)


async def create_order_event_notifications(db: AsyncSession, order: Order, event_type: str) -> list[Notification]:
    table_name = getattr(order, "table_name", None) or (order.table.name if order.table else None)
    order_label = f"#{str(order.id)[:8]}"
    place = table_name or "Takeaway"
    notifications: list[Notification] = []

    if event_type == "order.created":
        notifications.append(
            await create_notification(
                db,
                order_id=order.id,
                recipient_role=NotificationRecipientRole.kitchen_staff,
                event_type=event_type,
                title="New order",
                message=f"Order {order_label} from {place} is waiting in the kitchen queue.",
            )
        )
    elif event_type == "order.ready":
        notifications.append(
            await create_notification(
                db,
                order_id=order.id,
                recipient_role=NotificationRecipientRole.waiter,
                event_type=event_type,
                title="Order ready",
                message=f"Order {order_label} from {place} is ready to serve.",
            )
        )
    elif event_type == "waiter.called":
        notifications.append(
            await create_notification(
                db,
                order_id=order.id,
                recipient_role=NotificationRecipientRole.waiter,
                event_type=event_type,
                title="Waiter requested",
                message=f"{place} needs assistance.",
            )
        )
    elif event_type == "order.completed":
        notifications.append(
            await create_notification(
                db,
                order_id=order.id,
                recipient_role=NotificationRecipientRole.waiter,
                event_type=event_type,
                title="Payment received",
                message=f"Payment for order {order_label} from {place} was completed.",
            )
        )

    if event_type in {"order.preparing", "order.ready", "order.served", "order.completed"}:
        title_by_event = {
            "order.preparing": "Order in preparation",
            "order.ready": "Order ready",
            "order.served": "Order served",
            "order.completed": "Order completed",
        }
        message_by_event = {
            "order.preparing": f"Order {order_label} is now being prepared.",
            "order.ready": f"Order {order_label} is ready.",
            "order.served": f"Order {order_label} has been served.",
            "order.completed": f"Order {order_label} payment received. Thank you!",
        }
        if order.customer_user_id:
            notifications.append(
                await create_notification(
                    db,
                    order_id=order.id,
                    recipient_role=NotificationRecipientRole.customer,
                    recipient_user_id=order.customer_user_id,
                    event_type=event_type,
                    title=title_by_event[event_type],
                    message=message_by_event[event_type],
                )
            )
        if order.guest_session_id:
            notifications.append(
                await create_notification(
                    db,
                    order_id=order.id,
                    recipient_role=NotificationRecipientRole.customer,
                    guest_session_id=order.guest_session_id,
                    event_type=event_type,
                    title=title_by_event[event_type],
                    message=message_by_event[event_type],
                )
            )
    return notifications


def mark_read(notification: Notification) -> None:
    notification.read_at = datetime.now(UTC)


def mark_delivered(notification: Notification) -> None:
    if notification.acknowledged_at:
        return
    now = datetime.now(UTC)
    notification.status = NotificationStatus.delivered
    notification.delivered_at = notification.delivered_at or now
    notification.last_delivery_attempt_at = now
    notification.delivery_attempts = (notification.delivery_attempts or 0) + 1


def mark_acknowledged(notification: Notification) -> None:
    now = datetime.now(UTC)
    notification.status = NotificationStatus.acknowledged
    notification.acknowledged_at = now
    notification.delivered_at = notification.delivered_at or now
    if not notification.read_at:
        notification.read_at = now


def mark_escalated(notification: Notification) -> None:
    notification.escalated = True
    notification.last_delivery_attempt_at = datetime.now(UTC)
    notification.delivery_attempts = (notification.delivery_attempts or 0) + 1



