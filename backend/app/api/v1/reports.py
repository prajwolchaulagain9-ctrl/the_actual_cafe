from datetime import datetime, timedelta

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


@router.get("/platform-summary")
@limiter.limit("30/minute")
async def platform_summary(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_can_view_analytics),
) -> dict:
    # Platform admins see all-platform data; cafe roles are scoped to their cafe.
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
async def summary(request: Request, date_from: datetime | None = None, date_to: datetime | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> dict:
    filters = [Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES)]
    if date_from:
        filters.append(Order.created_at >= date_from)
    if date_to:
        filters.append(Order.created_at <= date_to)
    query = select(func.coalesce(func.sum(Order.grand_total), 0), func.count(Order.id), func.coalesce(func.avg(Order.grand_total), 0)).where(*filters)
    revenue, orders, avg_order = (await db.execute(query)).one()
    return {"revenue": revenue, "orders": orders, "avg_order_value": avg_order}


@router.get("/payments")
@limiter.limit("30/minute")
async def payments(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    rows = (await db.execute(select(Order.payment_method, func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0)).where(Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES)).group_by(Order.payment_method))).all()
    return [{"payment_method": method, "orders": count, "total": total} for method, count, total in rows]


@router.get("/items")
@limiter.limit("30/minute")
async def items(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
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
            .where(Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES))
            .group_by(OrderItem.menu_item_id, MenuItem.name_en, MenuItem.name_ne)
            .order_by(func.sum(OrderItem.subtotal).desc())
        )
    ).all()
    return [{"menu_item_id": item_id, "name_en": name_en, "name_ne": name_ne, "quantity": qty, "total": total} for item_id, name_en, name_ne, qty, total in rows]


@router.get("/staff")
@limiter.limit("30/minute")
async def staff(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    rows = (
        await db.execute(
            select(
                Order.waiter_id,
                User.name,
                func.count(Order.id),
                func.coalesce(func.sum(Order.grand_total), 0),
            )
            .outerjoin(User, Order.waiter_id == User.id)
            .where(Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES))
            .group_by(Order.waiter_id, User.name)
            .order_by(func.count(Order.id).desc())
        )
    ).all()
    return [{"waiter_id": str(waiter_id) if waiter_id else None, "name": name, "orders": count, "total": float(total)} for waiter_id, name, count, total in rows]


@router.get("/hourly-heatmap")
@limiter.limit("30/minute")
async def hourly_heatmap(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    rows = (await db.execute(select(func.extract("hour", Order.created_at), func.count(Order.id)).where(Order.cafe_id == user.cafe_id, Order.status.in_(PAID_STATUSES)).group_by(func.extract("hour", Order.created_at)))).all()
    return [{"hour": int(hour), "orders": count} for hour, count in rows]


@router.get("/daily-trend")
@limiter.limit("30/minute")
async def daily_trend(
    request: Request,
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[dict]:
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
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> dict:
    rows = (
        await db.execute(
            select(Review.rating, func.count(Review.id))
            .where(Review.cafe_id == user.cafe_id)
            .group_by(Review.rating)
        )
    ).all()
    distribution = {i: 0 for i in range(1, 6)}
    for rating, count in rows:
        if rating in distribution:
            distribution[rating] = count
    total = sum(distribution.values())
    avg_rating = (
        sum(r * c for r, c in distribution.items()) / total if total > 0 else 0.0
    )
    return {
        "distribution": distribution,
        "total": total,
        "avg_rating": round(avg_rating, 2),
    }
