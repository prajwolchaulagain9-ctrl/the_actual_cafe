from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy import case, func, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import resolve_cafe_for_user
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import require_platform_admin, require_staff
from app.models.domain import Cafe, Customer, MenuItem, Order, OrderItem, PaymentStatus, Review, User

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/platform-summary")
@limiter.limit("30/minute")
async def platform_summary(
    request: Request,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_platform_admin),
) -> dict:
    order_filters = []
    if date_from:
        order_filters.append(Order.created_at >= date_from)
    if date_to:
        order_filters.append(Order.created_at <= date_to)

    revenue_expr = func.coalesce(func.sum(Order.grand_total), 0)
    paid_revenue_expr = func.coalesce(func.sum(case((Order.payment_status == PaymentStatus.paid, Order.grand_total), else_=0)), 0)
    order_join_condition = Order.cafe_id == Cafe.id
    if order_filters:
        order_join_condition = order_join_condition & order_filters[0]
    if len(order_filters) == 2:
        order_join_condition = order_join_condition & order_filters[1]

    cafe_rows = (
        await db.execute(
            select(
                Cafe.id,
                Cafe.name,
                Cafe.is_active,
                func.count(Order.id),
                revenue_expr,
                paid_revenue_expr,
            )
            .outerjoin(Order, order_join_condition if order_filters else (Order.cafe_id == Cafe.id) & true())
            .group_by(Cafe.id)
            .order_by(revenue_expr.desc(), Cafe.name)
        )
    ).all()

    totals = (
        await db.execute(
            select(
                func.coalesce(func.sum(Order.grand_total), 0),
                func.count(Order.id),
                func.coalesce(func.avg(Order.grand_total), 0),
            ).where(*order_filters)
        )
    ).one()
    active_cafes = await db.scalar(select(func.count(Cafe.id)).where(Cafe.is_active.is_(True)))
    customers = await db.scalar(select(func.count(Customer.id)))
    reviews = await db.scalar(select(func.count(Review.id)))

    return {
        "total_revenue": totals[0],
        "total_orders": totals[1],
        "avg_order_value": totals[2],
        "active_cafes": active_cafes or 0,
        "customers": customers or 0,
        "reviews": reviews or 0,
        "cafes": [
            {
                "cafe_id": str(cafe_id),
                "name": name,
                "is_active": is_active,
                "orders": orders,
                "revenue": revenue,
                "paid_revenue": paid_revenue,
            }
            for cafe_id, name, is_active, orders, revenue, paid_revenue in cafe_rows
        ],
    }


@router.get("/summary")
@limiter.limit("30/minute")
async def summary(request: Request, cafe_id: uuid.UUID | None = None, date_from: datetime | None = None, date_to: datetime | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> dict:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    query = select(func.coalesce(func.sum(Order.grand_total), 0), func.count(Order.id), func.coalesce(func.avg(Order.grand_total), 0))
    query = query.where(Order.cafe_id == resolved_cafe_id)
    if date_from:
        query = query.where(Order.created_at >= date_from)
    if date_to:
        query = query.where(Order.created_at <= date_to)
    revenue, orders, avg_order = (await db.execute(query)).one()
    return {"revenue": revenue, "orders": orders, "avg_order_value": avg_order}


@router.get("/payments")
@limiter.limit("30/minute")
async def payments(request: Request, cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    rows = (await db.execute(select(Order.payment_method, func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0)).where(Order.cafe_id == resolved_cafe_id).group_by(Order.payment_method))).all()
    return [{"payment_method": method, "orders": count, "total": total} for method, count, total in rows]


@router.get("/items")
@limiter.limit("30/minute")
async def items(request: Request, cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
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
            .where(Order.cafe_id == resolved_cafe_id)
            .group_by(OrderItem.menu_item_id, MenuItem.name_en, MenuItem.name_ne)
            .order_by(func.sum(OrderItem.subtotal).desc())
        )
    ).all()
    return [{"menu_item_id": item_id, "name_en": name_en, "name_ne": name_ne, "quantity": qty, "total": total} for item_id, name_en, name_ne, qty, total in rows]


@router.get("/staff")
@limiter.limit("30/minute")
async def staff(request: Request, cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    rows = (await db.execute(select(Order.waiter_id, func.count(Order.id), func.coalesce(func.sum(Order.grand_total), 0)).where(Order.cafe_id == resolved_cafe_id).group_by(Order.waiter_id))).all()
    return [{"waiter_id": waiter_id, "orders": count, "total": total} for waiter_id, count, total in rows]


@router.get("/hourly-heatmap")
@limiter.limit("30/minute")
async def hourly_heatmap(request: Request, cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    rows = (await db.execute(select(func.extract("hour", Order.created_at), func.count(Order.id)).where(Order.cafe_id == resolved_cafe_id).group_by(func.extract("hour", Order.created_at)))).all()
    return [{"hour": int(hour), "orders": count} for hour, count in rows]
