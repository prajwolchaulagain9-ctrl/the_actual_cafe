import uuid
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import Date, String, case, cast, func, literal, select
from sqlalchemy.orm import aliased, selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_customer, require_staff, utc_now
from app.models.domain import (
    AuditStatus,
    Cafe,
    CafeSettings,
    Customer,
    KhataTransaction,
    KhataTransactionType,
    MenuItem,
    Order,
    OrderItem,
    OrderStatus,
    PaymentStatus,
    QrScanEvent,
    Table,
    User,
)
from app.schemas.admin import CustomerCreate, CustomerCrmOrderResponse, CustomerCrmResponse, CustomerKhataTransactionResponse, CustomerNotesUpdate, CustomerResponse, CustomerVisitAnalyticsResponse, CustomerWhatsAppInfoResponse, KhataTransactionRequest
from app.schemas.cafes import CafePublicResponse, normalize_customer_theme
from app.schemas.customer_portal import CustomerAnalyticsResponse, CustomerOrderAnalyticsPoint, CustomerSummaryResponse, CustomerTopItemAnalytics
from app.services.loyalty import loyalty_balance
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/customers", tags=["customers"])
PAID_STATUSES = (OrderStatus.completed,)
ACTIVE_ORDER_STATUSES = (
    OrderStatus.pending,
    OrderStatus.confirmed,
    OrderStatus.preparing,
    OrderStatus.ready,
    OrderStatus.served,
    OrderStatus.billed,
)


async def sync_customer_directory(db: AsyncSession, cafe_id: uuid.UUID) -> None:
    """Materialize cafe CRM rows from paid orders and logged-in QR scans."""
    order_rows = (
        await db.execute(
            select(
                Order.customer_user_id,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
                func.min(Order.created_at),
            )
            .where(
                Order.cafe_id == cafe_id,
                Order.customer_user_id.is_not(None),
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(Order.customer_user_id)
        )
    ).all()

    changed = False
    for user_id, visits, spent, first_seen in order_rows:
        customer = (await db.execute(select(Customer).where(Customer.user_id == user_id))).scalar_one_or_none()
        order_user = await db.get(User, user_id)
        if customer:
            if customer.cafe_id == cafe_id:
                customer.total_visits = int(visits or 0)
                customer.total_spent = Decimal(str(spent or "0.00"))
                changed = True
            continue
        if not order_user or not order_user.phone:
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=user_id,
            name=order_user.name,
            phone=order_user.phone,
            email=order_user.email,
            total_visits=int(visits or 0),
            total_spent=Decimal(str(spent or "0.00")),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or order_user.created_at or utc_now(),
        ))
        changed = True

    phone_order_rows = (
        await db.execute(
            select(
                Order.customer_phone,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
                func.min(Order.created_at),
            )
            .where(
                Order.cafe_id == cafe_id,
                Order.customer_phone.is_not(None),
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(Order.customer_phone)
        )
    ).all()

    for phone, visits, spent, first_seen in phone_order_rows:
        if not phone:
            continue
        exists = (await db.execute(select(Customer).where(Customer.phone == phone))).scalar_one_or_none()
        if exists:
            if exists.cafe_id == cafe_id:
                exists.total_visits = max(exists.total_visits, int(visits or 0))
                exists.total_spent = max(exists.total_spent, Decimal(str(spent or "0.00")))
                changed = True
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=None,
            name=None,
            phone=phone,
            email=None,
            total_visits=int(visits or 0),
            total_spent=Decimal(str(spent or "0.00")),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or utc_now(),
        ))
        changed = True
    scan_users = (
        await db.execute(
            select(User, func.min(QrScanEvent.scanned_at))
            .join(QrScanEvent, QrScanEvent.customer_user_id == User.id)
            .join(Table, Table.id == QrScanEvent.table_id)
            .outerjoin(Customer, Customer.user_id == User.id)
            .where(
                Table.cafe_id == cafe_id,
                User.phone.is_not(None),
                Customer.id.is_(None),
            )
            .group_by(User.id)
        )
    ).all()

    for scan_user, first_seen in scan_users:
        existing_phone = (await db.execute(select(Customer).where(Customer.phone == scan_user.phone))).scalar_one_or_none()
        if existing_phone:
            continue
        db.add(Customer(
            cafe_id=cafe_id,
            user_id=scan_user.id,
            name=scan_user.name,
            phone=scan_user.phone or "",
            email=scan_user.email,
            total_visits=0,
            total_spent=Decimal("0.00"),
            khata_balance=Decimal("0.00"),
            created_at=first_seen or scan_user.created_at or utc_now(),
        ))
        changed = True

    if changed:
        await db.commit()


async def _cafe_context(db: AsyncSession, table_id: uuid.UUID | None) -> tuple[uuid.UUID | None, Cafe | None, CafeSettings | None]:
    if table_id is None:
        return None, None, None
    table = await db.get(Table, table_id)
    if not table:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
    cafe = (await db.execute(select(Cafe).options(selectinload(Cafe.brand)).where(Cafe.id == table.cafe_id))).scalar_one_or_none()
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == table.cafe_id))).scalar_one_or_none()
    return table.cafe_id, cafe, settings


def _serialize_public_cafe(cafe: Cafe | None, settings: CafeSettings | None) -> CafePublicResponse | None:
    if not cafe or not settings:
        return None
    return CafePublicResponse(
        id=cafe.id,
        name=cafe.brand.name if cafe.brand else settings.cafe_name,
        name_ne=settings.cafe_name_ne,
        description=settings.description,
        address=settings.address,
        phone=settings.phone,
        image_url=settings.image_url,
        logo_url=settings.logo_url,
        customer_theme=normalize_customer_theme(settings.customer_theme),
    )


def _compute_streak_metrics(scan_days: list) -> tuple[int, int, int]:
    if not scan_days:
        return 0, 0, 0
    ordered = sorted(scan_days)
    total = len(ordered)
    longest = 1
    current_run = 1
    for idx in range(1, len(ordered)):
        if (ordered[idx] - ordered[idx - 1]).days == 1:
            current_run += 1
        else:
            longest = max(longest, current_run)
            current_run = 1
    longest = max(longest, current_run)

    today = utc_now().astimezone(UTC).date()
    last_day = ordered[-1]
    if (today - last_day).days > 1:
        current = 0
    else:
        current = 1
        for idx in range(len(ordered) - 1, 0, -1):
            if (ordered[idx] - ordered[idx - 1]).days == 1:
                current += 1
            else:
                break
    return current, longest, total


def _customer_note_meta(customer: Customer) -> tuple[str | None, datetime | None, str | None]:
    note = getattr(customer, "crm_note", None)
    updated_at = getattr(customer, "crm_note_updated_at", None)
    updated_by = getattr(customer, "crm_note_updated_by", None)
    return note, updated_at, updated_by


async def _customer_crm_response(db: AsyncSession, customer: Customer) -> CustomerCrmResponse:
    note, note_updated_at, note_updated_by = _customer_note_meta(customer)
    order_filters = [Order.cafe_id == customer.cafe_id]
    if customer.user_id is not None:
        order_filters.append(Order.customer_user_id == customer.user_id)
    else:
        order_filters.append(Order.customer_phone == customer.phone)

    totals_row = (
        await db.execute(
            select(
                func.max(Order.created_at),
                func.coalesce(func.avg(Order.grand_total), 0),
                func.min(Order.created_at),
                func.max(Order.created_at),
            )
            .where(
                *order_filters,
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
        )
    ).one()

    last_visit_at = totals_row[0]
    average_order_value = Decimal(str(totals_row[1] or '0.00'))
    first_paid_at = totals_row[2]
    last_paid_at = totals_row[3]
    visit_frequency_days = None
    if first_paid_at and last_paid_at and customer.total_visits > 1:
        span_days = max(1, (last_paid_at - first_paid_at).days)
        visit_frequency_days = (Decimal(span_days) / Decimal(customer.total_visits - 1)).quantize(Decimal('0.01'))

    recent_order_rows = (
        await db.execute(
            select(
                Order.id,
                Order.created_at,
                Order.grand_total,
                Order.status,
                Order.payment_status,
                func.count(OrderItem.id).label('item_count'),
            )
            .outerjoin(OrderItem, OrderItem.order_id == Order.id)
            .where(*order_filters)
            .group_by(Order.id)
            .order_by(Order.created_at.desc())
            .limit(6)
        )
    ).all()
    recent_orders = [
        CustomerCrmOrderResponse(
            id=row.id,
            created_at=row.created_at,
            grand_total=row.grand_total,
            status=row.status.value if hasattr(row.status, 'value') else str(row.status),
            payment_status=row.payment_status.value if hasattr(row.payment_status, 'value') else str(row.payment_status),
            item_count=int(row.item_count or 0),
        )
        for row in recent_order_rows
    ]

    staff_alias = aliased(User)
    khata_rows = (
        await db.execute(
            select(
                KhataTransaction.id,
                KhataTransaction.type,
                KhataTransaction.amount,
                KhataTransaction.description,
                KhataTransaction.created_at,
                staff_alias.name,
            )
            .outerjoin(staff_alias, staff_alias.id == KhataTransaction.staff_id)
            .where(KhataTransaction.customer_id == customer.id)
            .order_by(KhataTransaction.created_at.desc())
            .limit(12)
        )
    ).all()
    khata_transactions = [
        CustomerKhataTransactionResponse(
            id=row.id,
            type=row.type,
            amount=row.amount,
            description=row.description,
            created_at=row.created_at,
            staff_name=row.name,
        )
        for row in khata_rows
    ]

    loyalty_points_balance = await loyalty_balance(db, customer.user_id) if customer.user_id else 0
    favorite_row = (
        await db.execute(
            select(
                MenuItem.name_en,
                func.sum(OrderItem.quantity).label('quantity'),
            )
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(
                *order_filters,
                Order.status == OrderStatus.completed,
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(MenuItem.name_en)
            .order_by(func.sum(OrderItem.quantity).desc(), func.max(Order.created_at).desc())
            .limit(1)
        )
    ).first()
    favorite_item_name = favorite_row.name_en if favorite_row else None
    favorite_item_count = int(favorite_row.quantity or 0) if favorite_row else 0

    return CustomerCrmResponse(
        customer=CustomerResponse.model_validate(customer),
        note=note,
        note_updated_at=note_updated_at,
        note_updated_by=note_updated_by,
        last_visit_at=last_visit_at,
        average_order_value=average_order_value,
        visit_frequency_days=visit_frequency_days,
        recent_orders=recent_orders,
        loyalty_points_balance=loyalty_points_balance,
        favorite_item_name=favorite_item_name,
        favorite_item_count=favorite_item_count,
        khata_transactions=khata_transactions,
    )


@router.get("/me/summary", response_model=CustomerSummaryResponse)
async def customer_summary(
    table_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_customer),
) -> CustomerSummaryResponse:
    cafe_id, cafe, settings = await _cafe_context(db, table_id)
    points = await loyalty_balance(db, user.id)
    active_order_query = (
        select(Order.id)
        .where(Order.customer_user_id == user.id, Order.status.in_(ACTIVE_ORDER_STATUSES))
        .order_by(Order.created_at.desc())
        .limit(1)
    )
    if cafe_id is not None:
        active_order_query = active_order_query.where(Order.cafe_id == cafe_id)
    active_order_id = (await db.execute(active_order_query)).scalar_one_or_none()
    return CustomerSummaryResponse(
        customer_name=user.name,
        points_balance=points,
        cafe=_serialize_public_cafe(cafe, settings),
        plan_tier=cafe.plan_tier if cafe else None,
        active_order_id=active_order_id,
    )


@router.get("/me/analytics", response_model=CustomerAnalyticsResponse)
async def customer_analytics(
    table_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_customer),
) -> CustomerAnalyticsResponse:
    cafe_id, _, _ = await _cafe_context(db, table_id)
    if cafe_id is None:
        return CustomerAnalyticsResponse()

    totals_row = (
        await db.execute(
            select(
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
                func.coalesce(func.avg(Order.grand_total), 0),
                func.coalesce(func.max(Order.grand_total), 0),
                func.coalesce(func.min(Order.grand_total), 0),
                func.max(Order.created_at),
            )
            .where(
                Order.customer_user_id == user.id,
                Order.cafe_id == cafe_id,
                Order.status.in_(PAID_STATUSES),
                Order.payment_status == PaymentStatus.paid,
            )
        )
    ).one()

    since = utc_now() - timedelta(days=42)
    week_bucket = func.date_trunc(literal('week'), Order.created_at)
    chart_rows = (
        await db.execute(
            select(
                week_bucket.label('bucket'),
                func.count(Order.id).label('orders'),
                func.coalesce(func.sum(Order.grand_total), 0).label('spend'),
            )
            .where(
                Order.customer_user_id == user.id,
                Order.cafe_id == cafe_id,
                Order.status.in_(PAID_STATUSES),
                Order.payment_status == PaymentStatus.paid,
                Order.created_at >= since,
            )
            .group_by(week_bucket)
        )
    ).all()
    chart = [
        CustomerOrderAnalyticsPoint(
            label=row.bucket.strftime('%b %d'),
            orders=int(row.orders or 0),
            spend=Decimal(str(row.spend or '0.00')),
        )
        for row in chart_rows
    ]

    top_item_rows = (
        await db.execute(
            select(
                MenuItem.id,
                MenuItem.name_en,
                func.sum(OrderItem.quantity).label('quantity'),
                func.coalesce(func.sum(OrderItem.subtotal), 0).label('spend'),
            )
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(
                Order.customer_user_id == user.id,
                Order.cafe_id == cafe_id,
                Order.status.in_(PAID_STATUSES),
                Order.payment_status == PaymentStatus.paid,
            )
            .group_by(MenuItem.id, MenuItem.name_en)
            .order_by(func.sum(OrderItem.quantity).desc(), func.coalesce(func.sum(OrderItem.subtotal), 0).desc())
            .limit(5)
        )
    ).all()
    top_items = [
        CustomerTopItemAnalytics(
            menu_item_id=row.id,
            name_en=row.name_en,
            quantity=int(row.quantity or 0),
            spend=Decimal(str(row.spend or '0.00')),
        )
        for row in top_item_rows
    ]

    scan_day_bucket = func.date_trunc(literal('day'), QrScanEvent.scanned_at)
    scan_day_rows = (
        await db.execute(
            select(scan_day_bucket.label('scan_day'))
            .join(Table, Table.id == QrScanEvent.table_id)
            .where(QrScanEvent.customer_user_id == user.id, Table.cafe_id == cafe_id)
            .group_by(scan_day_bucket)
        )
    ).scalars().all()
    scan_days = sorted([row.astimezone(UTC).date() for row in scan_day_rows if row is not None])
    current_streak, longest_streak, total_check_ins = _compute_streak_metrics(scan_days)

    return CustomerAnalyticsResponse(
        cafe_id=cafe_id,
        current_streak=current_streak,
        longest_streak=longest_streak,
        total_check_ins=total_check_ins,
        total_orders=int(totals_row[0] or 0),
        total_spend=Decimal(str(totals_row[1] or '0.00')),
        average_order_value=Decimal(str(totals_row[2] or '0.00')),
        highest_order_value=Decimal(str(totals_row[3] or '0.00')),
        lowest_order_value=Decimal(str(totals_row[4] or '0.00')) if totals_row[0] else Decimal('0.00'),
        last_order_at=totals_row[5],
        chart=chart,
        top_items=top_items,
    )


@router.get("", response_model=list[CustomerResponse])
async def list_customers(db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[Customer]:
    await sync_customer_directory(db, user.cafe_id)
    return (
        await db.execute(select(Customer).where(Customer.cafe_id == user.cafe_id).order_by(Customer.created_at.desc()))
    ).scalars().all()


@router.post("", response_model=CustomerResponse)
async def create_customer(payload: CustomerCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> Customer:
    customer = Customer(**payload.model_dump(), cafe_id=user.cafe_id)
    db.add(customer)
    await db.commit()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(customer_id: uuid.UUID, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Customer:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    return customer


@router.get("/{customer_id}/crm", response_model=CustomerCrmResponse)
async def get_customer_crm(customer_id: uuid.UUID, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> CustomerCrmResponse:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    return await _customer_crm_response(db, customer)


@router.get("/{customer_id}/whatsapp-info", response_model=CustomerWhatsAppInfoResponse)
async def get_customer_whatsapp_info(customer_id: uuid.UUID, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> CustomerWhatsAppInfoResponse:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})

    settings_row = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == staff.cafe_id))).scalar_one_or_none()
    cafe_name = settings_row.cafe_name if settings_row else "our cafe"
    customer_name = customer.name or "there"

    templates = [
        {"id": "thank_you", "label": "Thank You", "text": f"Hi {customer_name}, thank you for visiting {cafe_name}. We appreciate your support and hope to see you again soon."},
        {"id": "review", "label": "Review Request", "text": f"Hi {customer_name}, thank you for coming to {cafe_name}. If you enjoyed your visit, we would really value a quick review from you."},
        {"id": "come_again", "label": "Come Again", "text": f"Hi {customer_name}, we enjoyed serving you at {cafe_name}. Drop by again soon — we would love to welcome you back."},
        {"id": "custom", "label": "Custom Message", "text": ""},
    ]

    return CustomerWhatsAppInfoResponse(phone=customer.phone, customer_name=customer.name, templates=templates)


@router.get("/visit-analytics", response_model=CustomerVisitAnalyticsResponse)
async def customer_visit_analytics(
    days: int = 7,
    db: AsyncSession = Depends(get_db),
    staff: User = Depends(require_staff),
) -> CustomerVisitAnalyticsResponse:
    range_days = max(1, min(days, 30))
    start_date = utc_now().astimezone(UTC).date() - timedelta(days=range_days - 1)
    since = datetime.combine(start_date, time.min, tzinfo=UTC)
    customer_key = case(
        (Order.customer_user_id.is_not(None), func.concat('u:', cast(Order.customer_user_id, String))),
        (Order.customer_phone.is_not(None), func.concat('p:', Order.customer_phone)),
        else_=func.concat('o:', cast(Order.id, String)),
    )
    window_filters = [
        Order.cafe_id == staff.cafe_id,
        Order.status == OrderStatus.completed,
        Order.payment_status == PaymentStatus.paid,
        Order.created_at >= since,
    ]
    day_bucket = func.date_trunc(literal('day'), Order.created_at)
    daily_rows = (
        await db.execute(
            select(
                day_bucket.label('day'),
                func.count(Order.id).label('visits'),
                func.count(func.distinct(customer_key)).label('unique_customers'),
            )
            .where(*window_filters)
            .group_by(day_bucket)
            .order_by(day_bucket)
        )
    ).all()

    counts_subq = (
        select(
            customer_key.label('customer_key'),
            func.count(Order.id).label('visits'),
        )
        .where(*window_filters)
        .group_by(customer_key)
        .subquery()
    )
    unique_customers = int((await db.scalar(select(func.count()).select_from(counts_subq))) or 0)
    returning_customers = int((await db.scalar(select(func.count()).select_from(counts_subq).where(counts_subq.c.visits > 1))) or 0)

    today = utc_now().astimezone(UTC).date()
    daily_map = {
        row.day.astimezone(UTC).date() if hasattr(row.day, 'astimezone') else row.day: row
        for row in daily_rows
    }
    daily = []
    total_visits = 0
    today_visits = 0
    for offset in range(range_days):
        day = start_date + timedelta(days=offset)
        row = daily_map.get(day)
        visits = int(row.visits or 0) if row else 0
        uniq = int(row.unique_customers or 0) if row else 0
        total_visits += visits
        if day == today:
            today_visits = visits
        daily.append(CustomerVisitDayResponse(day=day.isoformat(), visits=visits, unique_customers=uniq))

    active_customers = unique_customers
    return CustomerVisitAnalyticsResponse(
        range_days=range_days,
        total_visits=total_visits,
        today_visits=today_visits,
        unique_customers=unique_customers,
        active_customers=active_customers,
        returning_customers=returning_customers,
        daily=daily,
    )


@router.patch("/{customer_id}/note", response_model=CustomerCrmResponse)
async def update_customer_note(customer_id: uuid.UUID, payload: CustomerNotesUpdate, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> CustomerCrmResponse:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    customer.crm_note = payload.note
    customer.crm_note_updated_at = utc_now()
    customer.crm_note_updated_by = staff.name
    await write_audit_log(
        db,
        request=request,
        action="customer.note_updated",
        status=AuditStatus.success,
        actor=staff,
        resource_type="customer",
        resource_id=str(customer.id),
        new_value={"note": payload.note},
    )
    await db.commit()
    await db.refresh(customer)
    return await _customer_crm_response(db, customer)


async def _khata(customer_id: uuid.UUID, tx_type: KhataTransactionType, payload: KhataTransactionRequest, request: Request, db: AsyncSession, staff: User) -> CustomerCrmResponse:
    customer = await db.get(Customer, customer_id)
    if not customer or customer.cafe_id != staff.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if tx_type == KhataTransactionType.charge:
        customer.khata_balance += payload.amount
        action = "khata.charge_added"
    elif tx_type == KhataTransactionType.payment:
        customer.khata_balance -= payload.amount
        action = "khata.payment_recorded"
    else:
        customer.khata_balance += payload.amount
        action = "khata.adjusted"
    db.add(KhataTransaction(customer_id=customer.id, type=tx_type, amount=payload.amount, description=payload.description, staff_id=staff.id))
    await write_audit_log(db, request=request, action=action, status=AuditStatus.success, actor=staff, resource_type="customer", resource_id=str(customer.id))
    await db.commit()
    await db.refresh(customer)
    return await _customer_crm_response(db, customer)


@router.post("/{customer_id}/charge", response_model=CustomerCrmResponse)
async def add_charge(customer_id: uuid.UUID, payload: KhataTransactionRequest, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> CustomerCrmResponse:
    return await _khata(customer_id, KhataTransactionType.charge, payload, request, db, staff)


@router.post("/{customer_id}/payment", response_model=CustomerCrmResponse)
async def record_payment(customer_id: uuid.UUID, payload: KhataTransactionRequest, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> CustomerCrmResponse:
    return await _khata(customer_id, KhataTransactionType.payment, payload, request, db, staff)