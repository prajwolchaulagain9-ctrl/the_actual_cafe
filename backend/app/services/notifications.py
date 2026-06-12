import uuid
from datetime import UTC, datetime

from sqlalchemy import Select, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.domain import Notification, NotificationRecipientRole, Order, User, UserRole


def room_for_role(role: NotificationRecipientRole, cafe_id: uuid.UUID | None) -> str:
    if role == NotificationRecipientRole.kitchen_staff:
        return f"kitchen:{cafe_id}" if cafe_id else "kitchen"
    if role == NotificationRecipientRole.waiter:
        return f"waiters:{cafe_id}" if cafe_id else "waiters"
    return "customers"


def customer_room(user_id: uuid.UUID) -> str:
    return f"customer:{user_id}"


def guest_room(guest_session_id: str) -> str:
    return f"guest:{guest_session_id}"


def table_room(qr_token: str) -> str:
    return f"table_{qr_token}"


def notification_payload(notification: Notification) -> dict[str, str | None]:
    return {
        "id": str(notification.id),
        "cafe_id": str(notification.cafe_id) if notification.cafe_id else None,
        "order_id": str(notification.order_id) if notification.order_id else None,
        "recipient_role": notification.recipient_role.value if notification.recipient_role else None,
        "recipient_user_id": str(notification.recipient_user_id) if notification.recipient_user_id else None,
        "guest_session_id": notification.guest_session_id,
        "event_type": notification.event_type,
        "title": notification.title,
        "message": notification.message,
        "created_at": notification.created_at.isoformat() if notification.created_at else None,
    }


async def create_notification(
    db: AsyncSession,
    *,
    event_type: str,
    title: str,
    message: str,
    cafe_id: uuid.UUID | None = None,
    order_id: uuid.UUID | None = None,
    recipient_role: NotificationRecipientRole | None = None,
    recipient_user_id: uuid.UUID | None = None,
    guest_session_id: str | None = None,
) -> Notification:
    notification = Notification(
        cafe_id=cafe_id,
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
    if user.role in {UserRole.admin, UserRole.platform_admin}:
        return query
    if user.role == UserRole.cafe_owner and user.cafe_id:
        return query.where(Notification.cafe_id == user.cafe_id)
    if user.role in {UserRole.waiter, UserRole.staff} and user.cafe_id:
        return query.where(
            Notification.cafe_id == user.cafe_id,
            Notification.recipient_role == NotificationRecipientRole.waiter,
        )
    if user.role == UserRole.kitchen_staff and user.cafe_id:
        return query.where(
            Notification.cafe_id == user.cafe_id,
            Notification.recipient_role == NotificationRecipientRole.kitchen_staff,
        )
    if user.role == UserRole.customer:
        return query.where(Notification.recipient_user_id == user.id)
    return query.where(Notification.id.is_(None))


def visible_notification_filter(user: User):
    if user.role in {UserRole.admin, UserRole.platform_admin}:
        return True
    if user.role == UserRole.cafe_owner and user.cafe_id:
        return Notification.cafe_id == user.cafe_id
    if user.role in {UserRole.waiter, UserRole.staff} and user.cafe_id:
        return (Notification.cafe_id == user.cafe_id) & (Notification.recipient_role == NotificationRecipientRole.waiter)
    if user.role == UserRole.kitchen_staff and user.cafe_id:
        return (Notification.cafe_id == user.cafe_id) & (Notification.recipient_role == NotificationRecipientRole.kitchen_staff)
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
                cafe_id=order.cafe_id,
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
                cafe_id=order.cafe_id,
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
                cafe_id=order.cafe_id,
                order_id=order.id,
                recipient_role=NotificationRecipientRole.waiter,
                event_type=event_type,
                title="Waiter requested",
                message=f"{place} needs assistance.",
            )
        )

    if event_type in {"order.preparing", "order.ready", "order.served"}:
        title_by_event = {
            "order.preparing": "Order in preparation",
            "order.ready": "Order ready",
            "order.served": "Order served",
        }
        message_by_event = {
            "order.preparing": f"Order {order_label} is now being prepared.",
            "order.ready": f"Order {order_label} is ready.",
            "order.served": f"Order {order_label} has been served.",
        }
        if order.customer_user_id:
            notifications.append(
                await create_notification(
                    db,
                    cafe_id=order.cafe_id,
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
                    cafe_id=order.cafe_id,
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
