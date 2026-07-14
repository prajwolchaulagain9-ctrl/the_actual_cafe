import random
import uuid
from datetime import UTC
from decimal import Decimal

from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from redis.asyncio import Redis
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import ACCESS_COOKIE, STAFF_ROLES, decode_token, require_customer, require_staff, require_waiter, user_has_role, user_is_customer, user_is_platform_admin, user_is_staff, utc_now
from app.api.v1.discounts import compute_discount_amount, resolve_valid_discount
from app.socket.server import sio
from app.models.domain import (
    AuditStatus,
    Customer,
    Discount,
    Kot,
    MenuItem,
    Order,
    OrderItem,
    OrderItemStatus,
    OrderStatus,
    PaymentStatus,
    Review,
    Table,
    User,
    UserRole,
)
from app.schemas.orders import OrderCreate, OrderItemsAdd, OrderPayRequest, OrderResponse, OrderStatusUpdate, OrderUpdate
from app.services.loyalty import apply_redemption_to_order, award_order_points, reverse_order_redemption
from app.services.notifications import create_order_event_notifications, customer_room, guest_room, notification_payload, room_for_role
from app.utils.audit import emit_structured_event, write_audit_log
from app.utils.menu_specials import menu_effective_price
from app.utils.validation import money

router = APIRouter(prefix="/orders", tags=["orders"])
VAT_RATE = Decimal("0.13")

VALID_STATUS_TRANSITIONS: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.pending: {OrderStatus.ready, OrderStatus.cancelled},
    OrderStatus.ready: {OrderStatus.completed, OrderStatus.cancelled},
    OrderStatus.completed: set(),
    OrderStatus.cancelled: set(),
    # Legacy statuses — treated as pending if encountered in existing data
    OrderStatus.confirmed: {OrderStatus.ready, OrderStatus.cancelled},
    OrderStatus.preparing: {OrderStatus.ready, OrderStatus.cancelled},
    OrderStatus.served: {OrderStatus.completed, OrderStatus.cancelled},
    OrderStatus.billed: {OrderStatus.completed, OrderStatus.cancelled},
}

TERMINAL_STATUSES = {OrderStatus.completed, OrderStatus.cancelled}


async def optional_user_from_cookie(
    access_token: str | None,
    db: AsyncSession,
    settings: Settings,
) -> User | None:
    if not access_token:
        return None
    try:
        payload = decode_token(access_token, settings)
        if payload.get("typ") != "access":
            return None
        return await db.get(User, uuid.UUID(str(payload["sub"])))
    except Exception:
        return None


def ensure_order_access(order: Order, user: User) -> None:
    if user_is_platform_admin(user):
        return
    if user_has_role(user, STAFF_ROLES):
        if order.cafe_id == user.cafe_id:
            return
    if user.role == UserRole.customer and order.customer_user_id == user.id:
        return
    raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})


async def load_order_or_404(db: AsyncSession, order_id: uuid.UUID, cafe_id: uuid.UUID | None = None) -> Order:
    filters = [Order.id == order_id]
    if cafe_id is not None:
        filters.append(Order.cafe_id == cafe_id)
    order = (
        await db.execute(
            select(Order)
            .where(*filters)
            .options(selectinload(Order.items).selectinload(OrderItem.menu_item), selectinload(Order.table))
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    attach_order_display_fields(order)
    return order


def attach_order_display_fields(order: Order) -> Order:
    order.table_name = order.table.name if order.table else None
    return order


async def attach_customer_review_fields(db: AsyncSession, orders: list[Order], customer_user_id: uuid.UUID | None) -> list[Order]:
    if not orders or customer_user_id is None:
        for order in orders:
            order.review_id = None
        return orders
    order_ids = [order.id for order in orders]
    review_rows = (
        await db.execute(
            select(Review.id, Review.order_id)
            .where(Review.customer_user_id == customer_user_id, Review.order_id.in_(order_ids))
        )
    ).all()
    review_by_order = {row.order_id: row.id for row in review_rows if row.order_id is not None}
    for order in orders:
        order.review_id = review_by_order.get(order.id)
    return orders

async def recalculate_order(db: AsyncSession, order: Order) -> None:
    subtotal = Decimal("0.00")
    for item in order.items:
        subtotal += Decimal(item.subtotal)
    order.subtotal = money(subtotal)
    
    # Subtotal is now considered INCLUSIVE of VAT based on user preference.
    # We apply the discount to the inclusive subtotal.
    raw_grand = order.subtotal - order.discount_amount
    order.grand_total = money(max(Decimal("0.00"), raw_grand))
    
    # Extract the VAT portion from the final grand total
    # Formula: VAT = Total - (Total / (1 + VAT_RATE))
    vat_portion = order.grand_total - (order.grand_total / (Decimal("1") + VAT_RATE))
    order.vat_amount = money(vat_portion)


async def consume_discount_use(db: AsyncSession, discount: Discount) -> None:
    """Atomically increment uses_count, enforcing max_uses under concurrency.

    A plain ``discount.uses_count += 1`` is a read-modify-write that lets two
    concurrent orders both pass the limit check and exceed max_uses. The guarded
    UPDATE makes the increment-and-check a single atomic operation.
    """
    result = await db.execute(
        update(Discount)
        .where(
            Discount.id == discount.id,
            (Discount.max_uses.is_(None)) | (Discount.uses_count < Discount.max_uses),
        )
        .values(uses_count=Discount.uses_count + 1)
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=400, detail={"code": "COUPON_USED_UP", "message": "This coupon has reached its usage limit."})


async def release_discount_use(db: AsyncSession, order: Order) -> None:
    """Return a consumed coupon use when an order is cancelled."""
    if not order.discount_code:
        return
    await db.execute(
        update(Discount)
        .where(Discount.id == order.discount_code, Discount.uses_count > 0)
        .values(uses_count=Discount.uses_count - 1)
    )


async def describe_unavailable_items(db: AsyncSession, menu_ids: list[uuid.UUID], available: dict) -> str:
    """Build a customer-friendly message naming which cart items are unavailable."""
    missing_ids = [mid for mid in dict.fromkeys(menu_ids) if mid not in available]
    names = (await db.execute(select(MenuItem.name_en).where(MenuItem.id.in_(missing_ids)))).scalars().all()
    if names:
        return f"These items are no longer available: {', '.join(names)}. Please update your cart."
    return "One or more items in your cart are no longer available. Please update your cart."


async def next_bill_number(db: AsyncSession) -> str:
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtext('orders.bill_number'))"))
    year = utc_now().year
    prefix = f"INV-{year}/{str(year + 1)[-2:]}-"
    
    max_bill = await db.scalar(
        select(func.max(Order.bill_number))
        .where(Order.bill_number.like(f"{prefix}%"))
    )
    
    if max_bill:
        try:
            last_num = int(max_bill.split('-')[-1])
            next_num = last_num + 1
        except ValueError:
            next_num = 1
    else:
        next_num = 1
        
    return f"{prefix}{next_num:04d}"


def is_customer_user(user: User | None) -> bool:
    return user_is_customer(user)


def is_staff_user(user: User | None) -> bool:
    return user_has_role(user, STAFF_ROLES)


async def assign_random_waiter(db: AsyncSession, cafe_id: uuid.UUID) -> uuid.UUID | None:
    staff_ids = (
        await db.execute(
            select(User.id)
            .where(
                User.cafe_id == cafe_id,
                User.role.in_([UserRole.staff, UserRole.waiter, UserRole.kitchen_staff, UserRole.cashier, UserRole.admin, UserRole.branch_admin]),
                User.is_active.is_(True),
            )
        )
    ).scalars().all()
    if not staff_ids:
        return None
    return random.choice(staff_ids)


async def emit_notifications(notifications: list) -> None:
    for notification in notifications:
        payload = notification_payload(notification)
        if notification.recipient_role:
            room = room_for_role(notification.recipient_role)
            await sio.emit("notification:new", payload, room=room)
            if notification.event_type == "order.created":
                await sio.emit("order:created", payload, room=room)
            if notification.event_type == "order.ready":
                await sio.emit("order:ready", payload, room=room)
        if notification.recipient_user_id:
            await sio.emit("notification:new", payload, room=customer_room(notification.recipient_user_id))
            await sio.emit("order:status", payload, room=customer_room(notification.recipient_user_id))
        if notification.guest_session_id:
            await sio.emit("notification:new", payload, room=guest_room(notification.guest_session_id))
            await sio.emit("order:status", payload, room=guest_room(notification.guest_session_id))


@router.get("", response_model=list[OrderResponse])
async def list_orders(
    status: OrderStatus | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[Order]:
    query = (
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.menu_item), selectinload(Order.table))
        .where(Order.cafe_id == user.cafe_id)
        .order_by(Order.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    if status:
        query = query.where(Order.status == status)
    orders = [attach_order_display_fields(order) for order in (await db.execute(query)).scalars().all()]
    return await attach_customer_review_fields(db, orders, user.id)


@router.post("", response_model=OrderResponse)
@limiter.limit("30/minute")
async def create_order(
    request: Request,
    payload: OrderCreate,
    access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> Order:
    user = await optional_user_from_cookie(access_token, db, settings)
    table_id = payload.table_id
    qr_context = False
    table = None
    if payload.qr_token:
        table = (await db.execute(select(Table).where(Table.qr_token == payload.qr_token))).scalar_one_or_none()
        if not table:
            raise HTTPException(status_code=404, detail={"code": "INVALID_QR", "message": "Invalid QR code"})
        table_id = table.id
        qr_context = True
        client_host = request.client.host if request.client else "unknown"
        spam_key = f"customer-orders:{sanitize_redis_value(client_host)}:{sanitize_redis_value(payload.qr_token)}"
        count = await redis.incr(spam_key)
        if count == 1:
            await redis.expire(spam_key, 60 * 60)
        # A whole table often shares one wi-fi IP and orders several rounds, so keep
        # this generous — it only guards against runaway spam, not normal ordering.
        if count > 20:
            raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED", "message": "That's a lot of orders from this device. Please wait a few minutes before ordering again."})
    elif table_id:
        table = await db.get(Table, table_id)
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})

    if not is_staff_user(user) and not is_customer_user(user) and not qr_context:
        raise HTTPException(status_code=401, detail={"code": "LOGIN_REQUIRED", "message": "Please log in before ordering."})
    if user and is_staff_user(user) and not is_customer_user(user):
        pass  # all staff can place POS orders
    if not table_id and payload.order_type.value == "dine_in":
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Table is required for dine-in orders."})
    if payload.guest_session_id and not qr_context:
        raise HTTPException(status_code=403, detail={"code": "QR_REQUIRED", "message": "Guest ordering is only available from a valid table QR link."})

    cafe_id = table.cafe_id if table else (user.cafe_id if user else None)

    menu_ids = [item.menu_item_id for item in payload.items]
    if cafe_id is None:
        cafe_ids_from_items = (await db.execute(select(MenuItem.cafe_id).where(MenuItem.id.in_(menu_ids)).distinct())).scalars().all()
        if len(cafe_ids_from_items) == 1:
            cafe_id = cafe_ids_from_items[0]
        elif not cafe_ids_from_items:
            raise HTTPException(status_code=400, detail={"code": "BAD_REQUEST", "message": "Could not determine cafe."})
        else:
            raise HTTPException(status_code=422, detail={"code": "MULTI_CAFE", "message": "Items from multiple cafes cannot be ordered together."})

    menu_items = (
        await db.execute(
            select(MenuItem).where(MenuItem.id.in_(menu_ids), MenuItem.cafe_id == cafe_id, MenuItem.is_available.is_(True))
        )
    ).scalars().all()
    menu_by_id = {item.id: item for item in menu_items}
    if len(menu_by_id) != len(set(menu_ids)):
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": await describe_unavailable_items(db, menu_ids, menu_by_id)})

    assigned_waiter_id: uuid.UUID | None = None
    if is_staff_user(user):
        assigned_waiter_id = user.id
    elif cafe_id is not None:
        assigned_waiter_id = await assign_random_waiter(db, cafe_id)

    order = Order(
        cafe_id=cafe_id,
        table_id=table_id,
        waiter_id=assigned_waiter_id,
        customer_user_id=user.id if is_customer_user(user) else None,
        customer_session_id=payload.customer_session_id,
        guest_session_id=payload.guest_session_id if qr_context and not is_customer_user(user) else None,
        customer_phone=payload.customer_phone,
        status=OrderStatus.pending,
        order_type=payload.order_type,
        notes=payload.notes,
        kitchen_notes=payload.kitchen_notes,
    )
    db.add(order)
    await db.flush()
    for payload_item in payload.items:
        menu_item = menu_by_id[payload_item.menu_item_id]
        unit_price = menu_effective_price(menu_item)
        item_subtotal = money(unit_price * payload_item.quantity)
        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                quantity=payload_item.quantity,
                unit_price=unit_price,
                subtotal=item_subtotal,
                special_instructions=payload_item.special_instructions,
            )
        )
    await db.flush()
    await db.refresh(order)
    order = await load_order_or_404(db, order.id)
    await recalculate_order(db, order)
    if payload.discount_code:
        discount = await resolve_valid_discount(
            db, payload.discount_code, order.subtotal, cafe_id=order.cafe_id,
            customer_user_id=user.id if is_customer_user(user) else None,
        )
        await consume_discount_use(db, discount)
        order.discount_amount = compute_discount_amount(discount, order.subtotal)
        order.discount_code = discount.id
        await recalculate_order(db, order)
    redemption_info = None
    if is_customer_user(user) and payload.redeem_points:
        redemption_info = await apply_redemption_to_order(db, order=order, user_id=user.id, points_requested=payload.redeem_points)
    db.add(Kot(order_id=order.id))
    emit_structured_event(
        "order.created",
        actor_id=str(user.id) if user else None,
        actor_role=user.role.value if user else None,
        order_id=str(order.id),
        cafe_id=str(order.cafe_id),
        order_type=order.order_type.value,
        item_count=len(payload.items),
        qr_context=qr_context,
    )
    await write_audit_log(db, request=request, action="order.created", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id))
    notifications = await create_order_event_notifications(db, order, "order.created")
    await db.commit()
    await emit_notifications(notifications)
    # ── Emit direct assignment notification to the assigned waiter ─────────────
    if assigned_waiter_id and not is_staff_user(user):
        table_name = order.table.name if order.table else None
        await sio.emit(
            "order:assigned",
            {
                "order_id": str(order.id),
                "table_name": table_name,
                "table_id": str(order.table_id) if order.table_id else None,
                "item_count": len(payload.items),
                "grand_total": str(order.grand_total),
                "message": f"New order assigned to you from {table_name or 'Takeaway'}",
            },
            room=f"staff:{assigned_waiter_id}",
        )
    final_order = await load_order_or_404(db, order.id)
    if redemption_info and redemption_info.get("message"):
        final_order.loyalty_message = redemption_info["message"]
    return final_order


@router.get("/me", response_model=list[OrderResponse])
async def list_my_orders(
    status: OrderStatus | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_customer),
) -> list[Order]:
    query = (
        select(Order)
        .where(Order.customer_user_id == user.id)
        .options(selectinload(Order.items).selectinload(OrderItem.menu_item), selectinload(Order.table))
        .order_by(Order.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    if status:
        query = query.where(Order.status == status)
    orders = [attach_order_display_fields(order) for order in (await db.execute(query)).scalars().all()]
    return await attach_customer_review_fields(db, orders, user.id)


@router.get("/me/{order_id}", response_model=OrderResponse)
async def get_my_order(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_customer),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    await attach_customer_review_fields(db, [order], user.id)
    return order


@router.get("/guest/{order_id}", response_model=OrderResponse)
async def get_guest_order(
    order_id: uuid.UUID,
    guest_session_id: str = Query(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9:-]+$"),
    db: AsyncSession = Depends(get_db),
) -> Order:
    order = await load_order_or_404(db, order_id)
    if not order.guest_session_id or order.guest_session_id != guest_session_id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Not your order."})
    return order


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(order_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> Order:
    order = await load_order_or_404(db, order_id, cafe_id=user.cafe_id)
    return order


@router.put("/{order_id}", response_model=OrderResponse)
async def update_order(
    order_id: uuid.UUID,
    request: Request,
    payload: OrderUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    old_value = {"notes": order.notes, "kitchen_notes": order.kitchen_notes, "status": order.status.value}
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(order, key, value)
    await write_audit_log(db, request=request, action="order.updated", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True, mode="json"))
    await db.commit()
    return await load_order_or_404(db, order.id)


@router.patch("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: uuid.UUID,
    request: Request,
    payload: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    allowed = VALID_STATUS_TRANSITIONS.get(order.status, set())
    if payload.status not in allowed:
        raise HTTPException(status_code=422, detail={"code": "INVALID_TRANSITION", "message": f"Cannot transition from '{order.status.value}' to '{payload.status.value}'."})
    old_value = {"status": order.status.value}
    order.status = payload.status
    if payload.status == OrderStatus.cancelled:
        await reverse_order_redemption(db, order=order)
        await release_discount_use(db, order)
    emit_structured_event(
        "order.status_updated",
        actor_id=str(user.id),
        actor_role=user.role.value,
        order_id=str(order.id),
        cafe_id=str(order.cafe_id),
        old_status=old_value["status"],
        new_status=payload.status.value,
    )
    await write_audit_log(db, request=request, action="order.status_updated", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), old_value=old_value, new_value=payload.model_dump(mode="json"))
    notifications = await create_order_event_notifications(db, order, "order.ready") if payload.status == OrderStatus.ready else []
    if payload.status == OrderStatus.ready and order.waiter_id:
        # Notify assigned waiter directly via personal room
        await sio.emit(
            "order:ready",
            {"order_id": str(order.id), "table_name": order.table.name if order.table else None},
            room=f"staff:{order.waiter_id}",
        )
    await db.commit()
    await emit_notifications(notifications)
    return await load_order_or_404(db, order.id)


@router.post("/{order_id}/items", response_model=OrderResponse)
async def add_order_item(
    order_id: uuid.UUID,
    request: Request,
    payload: OrderItemsAdd,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    if order.status in TERMINAL_STATUSES or order.status == OrderStatus.billed:
        raise HTTPException(status_code=422, detail={"code": "ORDER_CLOSED", "message": "Cannot add items once an order has been billed, completed, or cancelled."})
    menu_ids = [item.menu_item_id for item in payload.items]
    menu_items = (
        await db.execute(select(MenuItem).where(MenuItem.id.in_(menu_ids), MenuItem.cafe_id == order.cafe_id, MenuItem.is_available.is_(True)))
    ).scalars().all()
    menu_by_id = {item.id: item for item in menu_items}
    if len(menu_by_id) != len(set(menu_ids)):
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": await describe_unavailable_items(db, menu_ids, menu_by_id)})
    for payload_item in payload.items:
        menu_item = menu_by_id[payload_item.menu_item_id]
        unit_price = menu_effective_price(menu_item)
        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                quantity=payload_item.quantity,
                unit_price=unit_price,
                subtotal=money(unit_price * payload_item.quantity),
                special_instructions=payload_item.special_instructions,
            )
        )
    await db.flush()
    order = await load_order_or_404(db, order_id)
    await recalculate_order(db, order)
    await write_audit_log(db, request=request, action="order.item_added", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id))
    await db.commit()
    return await load_order_or_404(db, order.id)


@router.patch("/{order_id}/pay", response_model=OrderResponse)
async def pay_order(
    order_id: uuid.UUID,
    request: Request,
    payload: OrderPayRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    for attempt in range(3):
        order = await load_order_or_404(db, order_id)
        ensure_order_access(order, user)
        if order.status not in {OrderStatus.pending, OrderStatus.ready, OrderStatus.served, OrderStatus.billed}:
            raise HTTPException(status_code=422, detail={"code": "INVALID_TRANSITION", "message": f"Cannot pay order in '{order.status.value}' status."})
        if payload.discount_code and not order.discount_code:
            discount = await resolve_valid_discount(
                db, payload.discount_code, order.subtotal, cafe_id=order.cafe_id,
                customer_user_id=order.customer_user_id,
            )
            await consume_discount_use(db, discount)
            order.discount_amount = money(Decimal(order.discount_amount) + compute_discount_amount(discount, order.subtotal))
            order.discount_code = discount.id
            await recalculate_order(db, order)
        if not order.bill_number:
            order.bill_number = await next_bill_number(db)
            
        order.payment_method = payload.payment_method
        order.payment_status = payload.payment_status
        order.status = OrderStatus.completed
        order.billed_at = utc_now()
        
        try:
            await db.flush()
        except IntegrityError:
            await db.rollback()
            if attempt == 2:
                raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "Could not generate a unique bill number. Please try again."})
            continue
            
        if payload.payment_status == PaymentStatus.paid:
            await award_order_points(db, order=order)
            if order.customer_user_id:
                customer = (await db.execute(select(Customer).where(Customer.user_id == order.customer_user_id))).scalar_one_or_none()
                if customer:
                    customer.total_visits += 1
                    customer.total_spent += order.grand_total
                else:
                    order_user = (await db.execute(select(User).where(User.id == order.customer_user_id))).scalar_one_or_none()
                    phone = order_user.phone if order_user else ""
                    if phone:
                        existing = (await db.execute(select(Customer).where(Customer.phone == phone))).scalar_one_or_none()
                        if existing:
                            existing.user_id = order.customer_user_id
                            existing.name = order_user.name if order_user else existing.name
                            existing.email = order_user.email if order_user else existing.email
                            existing.total_visits += 1
                            existing.total_spent += order.grand_total
                            customer = existing
                        else:
                            customer = Customer(
                                cafe_id=order.cafe_id,
                                user_id=order.customer_user_id,
                                name=order_user.name if order_user else "Unknown",
                                phone=phone,
                                email=order_user.email if order_user else None,
                                total_visits=1,
                                total_spent=order.grand_total,
                                khata_balance=Decimal("0.00"),
                                created_at=utc_now(),
                            )
                            db.add(customer)
                    else:
                        customer = Customer(
                            cafe_id=order.cafe_id,
                            user_id=order.customer_user_id,
                            name=order_user.name if order_user else "Unknown",
                            phone="",
                            email=order_user.email if order_user else None,
                            total_visits=1,
                            total_spent=order.grand_total,
                            khata_balance=Decimal("0.00"),
                            created_at=utc_now(),
                        )
                        db.add(customer)
        emit_structured_event(
            "order.payment_completed",
            actor_id=str(user.id),
            actor_role=user.role.value,
            order_id=str(order.id),
            cafe_id=str(order.cafe_id),
            payment_method=payload.payment_method.value,
            payment_status=payload.payment_status.value,
            grand_total=str(order.grand_total),
        )
        await write_audit_log(db, request=request, action="order.payment_completed", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), new_value=payload.model_dump(mode="json"))
        notifications = await create_order_event_notifications(db, order, "order.completed")
        try:
            await db.commit()
            await emit_notifications(notifications)
            return await load_order_or_404(db, order.id)
        except IntegrityError:
            await db.rollback()
            if attempt == 2:
                raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "Could not generate a unique bill number. Please try again."})
    return await load_order_or_404(db, order.id)


@router.post("/{order_id}/cancel", response_model=OrderResponse)
async def cancel_order(
    order_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    if order.status in TERMINAL_STATUSES:
        raise HTTPException(status_code=422, detail={"code": "ORDER_CLOSED", "message": "This order is already completed or cancelled."})
    order.status = OrderStatus.cancelled
    await reverse_order_redemption(db, order=order)
    await release_discount_use(db, order)
    await write_audit_log(db, request=request, action="order.cancelled", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id))
    await db.commit()
    return await load_order_or_404(db, order.id)


@router.post("/{order_id}/call-waiter")
@limiter.limit("3/minute")
async def call_waiter(
    request: Request,
    order_id: uuid.UUID,
    guest_session_id: str | None = Query(default=None, max_length=128, pattern=r"^[A-Za-z0-9:-]+$"),
    access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> dict:
    """Customer or QR guest notifies the waiter from the order tracking page."""
    user = await optional_user_from_cookie(access_token, db, settings)
    order = await load_order_or_404(db, order_id)

    # Allow only the owning customer or a QR guest whose session matches
    if user and is_customer_user(user):
        if order.customer_user_id != user.id:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Not your order."})
    elif not order.guest_session_id or order.guest_session_id != guest_session_id:
        # Not a logged-in customer and not a QR-guest order → reject
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Not your order."})

    # Rate-limit: one call per order per 2 minutes
    rate_key = f"waiter_call:{sanitize_redis_value(str(order_id))}"
    count = await redis.incr(rate_key)
    if count == 1:
        await redis.expire(rate_key, 120)
    if count > 1:
        raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED", "message": "Waiter already notified. Please wait 2 minutes."})

    table_name = order.table.name if order.table else None
    notifications = await create_order_event_notifications(db, order, "waiter.called")
    await db.commit()
    await emit_notifications(notifications)
    await sio.emit(
        "waiter:call",
        {
            "order_id": str(order_id),
            "table_name": table_name,
            "table_id": str(order.table_id) if order.table_id else None,
            "message": f"Table {table_name or 'Takeaway'} needs assistance.",
        },
        room="staff",
    )
    return {"ok": True, "message": "Waiter notified."}


# ── Remove a single item from an order ────────────────────────────────────────
@router.delete("/{order_id}/items/{item_id}", response_model=OrderResponse)
async def remove_order_item(
    order_id: uuid.UUID,
    item_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    if order.status in TERMINAL_STATUSES or order.status == OrderStatus.billed:
        raise HTTPException(status_code=422, detail={"code": "ORDER_CLOSED", "message": "Cannot edit items once an order has been billed, completed, or cancelled."})
    item = next((i for i in order.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Order item not found."})
    if len(order.items) == 1:
        raise HTTPException(status_code=422, detail={"code": "LAST_ITEM", "message": "Cannot remove the only item in an order. Cancel the order instead."})
    await db.delete(item)
    await db.flush()
    # Reload items after deletion
    order.items = [i for i in order.items if i.id != item_id]
    await recalculate_order(db, order)
    await write_audit_log(db, request=request, action="order.item_removed", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), new_value={"item_id": str(item_id)})
    await db.commit()
    return await load_order_or_404(db, order.id)


# ── Update quantity of a single order item ─────────────────────────────────────
class OrderItemQtyUpdate(BaseModel):
    quantity: int


@router.patch("/{order_id}/items/{item_id}", response_model=OrderResponse)
async def update_order_item_qty(
    order_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: OrderItemQtyUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_waiter),
) -> Order:
    if payload.quantity < 1:
        raise HTTPException(status_code=422, detail={"code": "INVALID_QTY", "message": "Quantity must be at least 1."})
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    if order.status in TERMINAL_STATUSES or order.status == OrderStatus.billed:
        raise HTTPException(status_code=422, detail={"code": "ORDER_CLOSED", "message": "Cannot edit items once an order has been billed, completed, or cancelled."})
    item = next((i for i in order.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Order item not found."})
    unit = Decimal(item.unit_price)
    item.quantity = payload.quantity
    item.subtotal = money(unit * payload.quantity)
    await recalculate_order(db, order)
    await write_audit_log(db, request=request, action="order.item_qty_updated", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), new_value={"item_id": str(item_id), "quantity": payload.quantity})
    await db.commit()
    return await load_order_or_404(db, order.id)


# ── Update status of a single order item ───────────────────────────────────────
class OrderItemStatusUpdate(BaseModel):
    status: OrderItemStatus

@router.patch("/{order_id}/items/{item_id}/status", response_model=OrderResponse)
async def update_order_item_status(
    order_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: OrderItemStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> Order:
    order = await load_order_or_404(db, order_id)
    ensure_order_access(order, user)
    if order.status in TERMINAL_STATUSES or order.status == OrderStatus.billed:
        raise HTTPException(status_code=422, detail={"code": "ORDER_CLOSED", "message": "Cannot edit items once an order has been billed, completed, or cancelled."})
    
    item = next((i for i in order.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Order item not found."})
    
    old_status = item.status
    item.status = payload.status

    await write_audit_log(db, request=request, action="order.item_status_updated", status=AuditStatus.success, actor=user, resource_type="order", resource_id=str(order.id), old_value={"item_id": str(item_id), "status": old_status.value}, new_value={"item_id": str(item_id), "status": payload.status.value})

    notifications = []
    # Auto-transition order to ready if all items are ready/served
    all_items_ready = all(i.status in {OrderItemStatus.ready, OrderItemStatus.served} for i in order.items)
    if all_items_ready and order.status in {OrderStatus.pending, OrderStatus.confirmed, OrderStatus.preparing}:
        order.status = OrderStatus.ready
        notifications = await create_order_event_notifications(db, order, "order.ready")

    await db.commit()
    await emit_notifications(notifications)

    await sio.emit("order:updated", {"order_id": str(order.id)}, room="staff")

    return await load_order_or_404(db, order.id)


@router.get("/{order_id}/whatsapp-info")
async def get_order_whatsapp_info(
    order_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    """Return phone number and pre-built WhatsApp message templates for an order."""
    from app.models.domain import CafeSettings
    order = await load_order_or_404(db, order_id, cafe_id=user.cafe_id)
    settings_row = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == order.cafe_id))).scalar_one_or_none()
    cafe_name = settings_row.cafe_name if settings_row else "our cafe"

    customer_phone: str | None = order.customer_phone
    if not customer_phone and order.customer_user_id:
        customer_user = await db.get(User, order.customer_user_id)
        if customer_user:
            customer_phone = customer_user.phone

    bill_lines = [f"  - {item.menu_item.name_en} x{item.quantity} = NPR {item.subtotal}" for item in order.items]
    bill_text = "\n".join(bill_lines)
    bill_summary = (
        f"*Bill Summary — {cafe_name}*\n"
        f"{bill_text}\n"
        f"Subtotal: NPR {order.subtotal}\n"
        f"Total: NPR {order.grand_total}"
    )

    templates = [
        {"id": "thank_you", "label": "Thank You", "text": f"Thank you for dining at {cafe_name}! We hope to see you again soon."},
        {"id": "come_again", "label": "Come Again", "text": f"Hi! We loved having you at {cafe_name}. Come visit us again — we have new items on the menu!"},
        {"id": "review", "label": "Review Request", "text": f"Thank you for visiting {cafe_name}! We would love your feedback. Please leave us a quick review — it means a lot to us."},
        {"id": "bill", "label": "Bill Summary", "text": bill_summary},
        {"id": "loyalty", "label": "Loyalty Points", "text": f"You have earned loyalty points at {cafe_name}! Visit us again to redeem them for discounts."},
        {"id": "custom", "label": "Custom Message", "text": ""},
    ]

    return {"phone": customer_phone, "templates": templates}