from datetime import datetime, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, Request
from sqlalchemy import Date, case, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import require_can_view_analytics, require_plan_feature, require_staff, utc_now
from app.models.domain import Customer, MenuItem, Order, OrderItem, OrderStatus, PaymentStatus, Review, User, UserRole

PAID_STATUSES = [OrderStatus.completed, OrderStatus.billed]

_plan = require_plan_feature("reports", require_staff)
router = APIRouter(prefix="/reports", tags=["reports"], dependencies=[Depends(_plan)])


def _order_window_filters(user: User, date_from: datetime | None = None, date_to: datetime | None = None) -> list:
    filters: list = [Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES)]
    if date_from:
        filters.append(Order.created_at >= date_from)
    if date_to:
        filters.append(Order.created_at <= date_to)
    return filters


def _review_window_filters(user: User, date_from: datetime | None = None, date_to: datetime | None = None) -> list:
    filters: list = [Review.cafe_id == user.cafe_id]
    if date_from:
        filters.append(Review.created_at >= date_from)
    if date_to:
        filters.append(Review.created_at <= date_to)
    return filters


@router.get("/platform-summary")
@limiter.limit("30/minute")
async def platform_summary(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_can_view_analytics),
) -> dict:
    is_platform_admin = user.role == UserRole.platform_admin
    order_filters: list = []
    if not is_platform_admin:
        order_filters.append(Order.cafe_id == user.cafe_id)
    order_filters.append(Order.status.in_(PAID_STATUSES))
    if date_from:
        order_filters.append(Order.created_at >= date_from)
    if date_to:
        order_filters.append(Order.created_at <= date_to)

    paid_revenue_expr = func.coalesce(func.sum(case((Order.payment_status == PaymentStatus.paid, Order.grand_total), else_=0)), 0)
    if is_platform_admin:
        customer_count = select(func.count(Customer.id)).scalar_subquery()
        review_count = select(func.count(Review.id)).scalar_subquery()
    else:
        customer_count = select(func.count(Customer.id)).where(Customer.cafe_id == user.cafe_id).scalar_subquery()
        review_count = select(func.count(Review.id)).where(Review.cafe_id == user.cafe_id).scalar_subquery()

    q = select(
        func.coalesce(func.sum(Order.grand_total), 0),
        func.count(Order.id),
        func.coalesce(func.avg(Order.grand_total), 0),
        paid_revenue_expr,
        customer_count.label("customers"),
        review_count.label("reviews"),
    )
    if order_filters:
        q = q.where(*order_filters)
    row = (await db.execute(q)).one()

    return {
        "total_revenue": row[0],
        "total_orders": row[1],
        "avg_order_value": row[2],
        "paid_revenue": row[3],
        "customers": row[4] or 0,
        "reviews": row[5] or 0,
    }


@router.get("/summary")
@limiter.limit("30/minute")
async def summary(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    filters = _order_window_filters(user, date_from, date_to)
    query = select(
        func.coalesce(func.sum(Order.grand_total), 0),
        func.count(Order.id),
        func.coalesce(func.avg(Order.grand_total), 0),
    ).where(*filters)
    revenue, orders, avg_order = (await db.execute(query)).one()
    return {"revenue": revenue, "orders": orders, "avg_order_value": avg_order}


@router.get("/payments")
@limiter.limit("30/minute")
async def payments(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(Order.payment_method, func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0))
            .where(*_order_window_filters(user, date_from, date_to))
            .group_by(Order.payment_method)
        )
    ).all()
    return [{"payment_method": method, "orders": count, "total": total} for method, count, total in rows]


@router.get("/items")
@limiter.limit("30/minute")
async def items(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(
                OrderItem.menu_item_id,
                MenuItem.name_en,
                MenuItem.name_ne,
                func.sum(OrderItem.quantity),
                func.sum(OrderItem.subtotal),
            )
            .join(Order, OrderItem.order_id == Order.id)
            .join(MenuItem, OrderItem.menu_item_id == MenuItem.id)
            .where(*_order_window_filters(user, date_from, date_to))
            .group_by(OrderItem.menu_item_id, MenuItem.name_en, MenuItem.name_ne)
            .order_by(func.sum(OrderItem.subtotal).desc())
        )
    ).all()
    return [{"menu_item_id": item_id, "name_en": name_en, "name_ne": name_ne, "quantity": qty, "total": total} for item_id, name_en, name_ne, qty, total in rows]


@router.get("/staff")
@limiter.limit("30/minute")
async def staff(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(
                Order.waiter_id,
                User.name,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
            )
            .outerjoin(User, Order.waiter_id == User.id)
            .where(*_order_window_filters(user, date_from, date_to))
            .group_by(Order.waiter_id, User.name)
            .order_by(func.count(Order.id).desc())
        )
    ).all()
    return [{"waiter_id": str(waiter_id) if waiter_id else None, "name": name, "orders": count, "total": float(total)} for waiter_id, name, count, total in rows]


@router.get("/hourly-heatmap")
@limiter.limit("30/minute")
async def hourly_heatmap(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(func.extract("hour", Order.created_at), func.count(Order.id))
            .where(*_order_window_filters(user, date_from, date_to))
            .group_by(func.extract("hour", Order.created_at))
        )
    ).all()
    return [{"hour": int(hour), "orders": count} for hour, count in rows]


@router.get("/daily-trend")
@limiter.limit("30/minute")
async def daily_trend(
    request: Request,
    days: int = 30,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    if date_from or date_to:
        rows = (
            await db.execute(
                select(
                    cast(Order.created_at, Date).label("day"),
                    func.count(Order.id).label("orders"),
                    func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
                )
                .where(*_order_window_filters(user, date_from, date_to))
                .group_by(cast(Order.created_at, Date))
                .order_by(cast(Order.created_at, Date))
            )
        ).all()
    else:
        cutoff = utc_now() - timedelta(days=max(1, min(days, 365)))
        rows = (
            await db.execute(
                select(
                    cast(Order.created_at, Date).label("day"),
                    func.count(Order.id).label("orders"),
                    func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
                )
                .where(Order.cafe_id == user.cafe_id, Order.created_at >= cutoff, Order.status.in_(PAID_STATUSES))
                .group_by(cast(Order.created_at, Date))
                .order_by(cast(Order.created_at, Date))
            )
        ).all()
    return [{"day": str(row.day), "orders": row.orders, "revenue": float(row.revenue)} for row in rows]


@router.get("/review-stats")
@limiter.limit("30/minute")
async def review_stats(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    rows = (
        await db.execute(
            select(Review.rating, func.count(Review.id))
            .where(*_review_window_filters(user, date_from, date_to))
            .group_by(Review.rating)
        )
    ).all()
    distribution = {i: 0 for i in range(1, 6)}
    for rating, count in rows:
        if rating in distribution:
            distribution[rating] = count
    total = sum(distribution.values())
    avg_rating = sum(r * c for r, c in distribution.items()) / total if total > 0 else 0.0
    return {
        "distribution": distribution,
        "total": total,
        "avg_rating": round(avg_rating, 2),
    }


@router.get("/inventory-consumption")
@limiter.limit("30/minute")
async def inventory_consumption(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(
                MenuItem.id,
                MenuItem.name_en,
                func.sum(OrderItem.quantity).label("quantity_sold"),
                func.coalesce(func.sum(OrderItem.subtotal), 0).label("sales_total"),
            )
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(*_order_window_filters(user, date_from, date_to))
            .group_by(MenuItem.id, MenuItem.name_en)
            .order_by(func.sum(OrderItem.quantity).desc(), func.coalesce(func.sum(OrderItem.subtotal), 0).desc())
        )
    ).all()
    return [
        {
            "menu_item_id": row.id,
            "name_en": row.name_en,
            "quantity_sold": int(row.quantity_sold or 0),
            "estimated_revenue": float(Decimal(str(row.sales_total or 0))),
            "estimated_units_consumed": int(row.quantity_sold or 0),
            "estimated_cost": 0.0,
        }
        for row in rows
    ]


@router.get("/restock-alerts")
@limiter.limit("30/minute")
async def restock_alerts(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    rows = (
        await db.execute(
            select(
                MenuItem.name_en,
                func.sum(OrderItem.quantity).label("quantity_sold"),
            )
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(
                Order.cafe_id == user.cafe_id,
                Order.status.in_(PAID_STATUSES),
                Order.created_at >= utc_now() - timedelta(days=14),
            )
            .group_by(MenuItem.name_en)
        )
    ).all()
    velocity = {row.name_en: int(row.quantity_sold or 0) for row in rows}

    inventory_rows = (
        await db.execute(
            select(MenuItem.name_en, func.count(OrderItem.id))
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(Order.cafe_id == user.cafe_id, Order.created_at >= utc_now() - timedelta(days=14))
            .group_by(MenuItem.name_en)
        )
    ).all()
    _ = inventory_rows

    from app.models.domain import Inventory

    items = (
        await db.execute(
            select(Inventory)
            .where(Inventory.cafe_id == user.cafe_id)
            .order_by(Inventory.current_stock.asc(), Inventory.name.asc())
        )
    ).scalars().all()

    result = []
    for item in items:
        current_stock = Decimal(str(item.current_stock or 0))
        min_threshold = Decimal(str(item.min_threshold or 0))
        deficit = max(Decimal("0.00"), min_threshold - current_stock)
        suggested = deficit if deficit > 0 else max(Decimal("0.00"), min_threshold * Decimal("0.5"))
        if current_stock <= min_threshold:
            result.append({
                "inventory_id": item.id,
                "name": item.name,
                "unit": item.unit,
                "current_stock": float(current_stock),
                "min_threshold": float(min_threshold),
                "severity": "critical" if current_stock == 0 else "low",
                "suggested_restock": float(suggested.quantize(Decimal("0.01"))),
                "suggested_action": f"Restock {item.name} by approximately {suggested.quantize(Decimal('0.01'))} {item.unit}.",
                "recent_usage_hint": velocity.get(item.name, 0),
            })
    return result


@router.get("/export")
@limiter.limit("20/minute")
async def export_report(
    request: Request,
    report: str = "summary",
    format: str = "csv",
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    selected_format = format.lower()
    if report == "summary":
        payload = await summary(request, date_from, date_to, db, user)
    elif report == "payments":
        payload = await payments(request, date_from, date_to, db, user)
    elif report == "items":
        payload = await items(request, date_from, date_to, db, user)
    elif report == "staff":
        payload = await staff(request, date_from, date_to, db, user)
    elif report == "reviews":
        payload = await review_stats(request, date_from, date_to, db, user)
    elif report == "inventory-consumption":
        payload = await inventory_consumption(request, date_from, date_to, db, user)
    else:
        payload = await summary(request, date_from, date_to, db, user)

    if selected_format == "pdf":
        if isinstance(payload, dict):
            lines = [f"{key}: {value}" for key, value in payload.items()]
        else:
            lines = [", ".join(f"{k}={v}" for k, v in row.items()) for row in payload]
        content = "Swad Link Report\n" + "\n".join(lines)
        return {
            "format": "pdf",
            "filename": f"{report}.pdf",
            "content_type": "application/pdf",
            "content": content,
        }

    rows: list[dict]
    if isinstance(payload, dict):
        rows = [payload]
    else:
        rows = payload
    if not rows:
        return {
            "format": "csv",
            "filename": f"{report}.csv",
            "content_type": "text/csv",
            "content": "",
        }
    headers = list(rows[0].keys())
    csv_lines = [",".join(headers)]
    for row in rows:
        csv_lines.append(",".join(str(row.get(header, "")) for header in headers))
    return {
        "format": "csv",
        "filename": f"{report}.csv",
        "content_type": "text/csv",
        "content": "\n".join(csv_lines),
    }


@router.get("/top-sellers")
@limiter.limit("60/minute")
async def top_sellers(
    request: Request,
    limit: int = 10,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
    """Return top menu items by quantity sold (all-time or filtered by date range)."""
    filters = _order_window_filters(user, date_from, date_to)
    rows = (
        await db.execute(
            select(
                MenuItem.id,
                MenuItem.name_en,
                func.sum(OrderItem.quantity).label("qty_sold"),
                func.coalesce(func.sum(OrderItem.subtotal), 0).label("revenue"),
            )
            .join(OrderItem, OrderItem.menu_item_id == MenuItem.id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(*filters)
            .group_by(MenuItem.id, MenuItem.name_en)
            .order_by(func.sum(OrderItem.quantity).desc())
            .limit(limit)
        )
    ).all()
    return [
        {
            "menu_item_id": str(row.id),
            "name": row.name_en,
            "qty_sold": int(row.qty_sold or 0),
            "revenue": float(row.revenue or 0),
        }
        for row in rows
    ]
