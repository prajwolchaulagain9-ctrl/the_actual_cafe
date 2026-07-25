import re
import secrets
import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import Date, cast, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.api.v1.cafes import _generate_slug, create_cafe_owner_account
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import hash_password, remember_password, require_platform_admin, utc_now
from app.models.domain import (
    AuditStatus,
    Cafe,
    CafeBrand,
    CafeRequest,
    CafeRequestStatus,
    CafeSettings,
    Category,
    Customer,
    Discount,
    Inventory,
    MenuItem,
    Order,
    OrderItem,
    OrderStatus,
    Review,
    Table,
    User,
    UserRole,
)

PAID_STATUSES = [OrderStatus.completed, OrderStatus.billed]
from app.schemas.cafes import CafeApproveRequest, CafeRejectRequest, CafeRegisterResponse, CafeRequestResponse
from app.services.email import send_cafe_approval_email, send_cafe_rejection_email
from app.utils.audit import write_audit_log
from app.utils.urls import get_public_frontend_origin
from app.utils.background import fire_and_forget
from app.utils.plans import days_remaining, extend_plan, sync_plan_status, trial_expires_at, paid_expires_at, PLAN_TIERS

router = APIRouter(prefix="/platform", tags=["platform"])


@router.get("/summary")
async def get_platform_summary(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> dict:
    pending_requests = (await db.execute(
        select(func.count(CafeRequest.id)).where(CafeRequest.status == CafeRequestStatus.pending)
    )).scalar() or 0
    
    # We count cafes where plan_expires_at is strictly in the past
    expired_cafes = (await db.execute(
        select(func.count(Cafe.id)).where(Cafe.plan_expires_at < utc_now())
    )).scalar() or 0

    return {
        "pending_requests": pending_requests,
        "expired_cafes": expired_cafes,
    }


@router.get("/cafe-requests", response_model=list[CafeRequestResponse])
async def list_cafe_requests(
    request_status: CafeRequestStatus | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> list[CafeRequest]:
    query = select(CafeRequest).order_by(CafeRequest.created_at.desc())
    if request_status:
        query = query.where(CafeRequest.status == request_status)
    return (await db.execute(query)).scalars().all()


@router.post("/cafe-requests/{request_id}/approve", response_model=CafeRegisterResponse)
async def approve_cafe_request(
    request: Request,
    request_id: uuid.UUID,
    payload: CafeApproveRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
    settings: Settings = Depends(get_settings),
) -> CafeRegisterResponse:
    cafe_request = await db.get(CafeRequest, request_id)
    if not cafe_request or cafe_request.status != CafeRequestStatus.pending:
        raise HTTPException(
            status_code=404,
            detail={"code": "REQUEST_NOT_FOUND", "message": "Request not found or already processed."},
        )

    existing_user = await db.scalar(
        select(User).where(User.email == cafe_request.owner_email)
    )

    if existing_user:
        slug = _generate_slug(cafe_request.cafe_name)
        random_suffix = secrets.token_hex(4)
        admin_login_token = f"{slug}-{random_suffix}"
        base_slug = slug
        counter = 1
        while await db.scalar(select(Cafe).where(Cafe.slug == slug)):
            slug = f"{base_slug}-{counter}"
            admin_login_token = f"{slug}-{random_suffix}"
            counter += 1
        brand = CafeBrand(name=cafe_request.cafe_name.strip(), slug=slug)
        db.add(brand)
        await db.flush()
        brand.owner_user_id = existing_user.id
        cafe = Cafe(
            brand_id=brand.id,
            name=cafe_request.cafe_name.strip(),
            slug=slug,
            admin_login_token=admin_login_token,
            is_active=True,
            plan_tier=cafe_request.requested_plan_tier,
            plan_expires_at=trial_expires_at() if cafe_request.requested_plan_tier == 'trial' else paid_expires_at(),
        )
        db.add(cafe)
        await db.flush()
        owner_password_hash = hash_password(payload.temp_password)
        existing_user.cafe_id = cafe.id
        existing_user.role = UserRole.cafe_owner
        existing_user.name = cafe_request.owner_name.strip()
        existing_user.phone = cafe_request.owner_phone
        existing_user.password_hash = owner_password_hash
        existing_user.is_active = True
        owner = existing_user
        await remember_password(db, owner, owner_password_hash)
        settings_row = CafeSettings(
            cafe_id=cafe.id,
            cafe_name=cafe_request.cafe_name.strip(),
            email=cafe_request.owner_email,
            phone=cafe_request.owner_phone,
        )
        db.add(settings_row)
    else:
        cafe, owner, admin_login_token = await create_cafe_owner_account(
            db,
            cafe_name=cafe_request.cafe_name,
            owner_name=cafe_request.owner_name,
            owner_email=cafe_request.owner_email,
            owner_password=payload.temp_password,
            owner_phone=cafe_request.owner_phone,
        )
        cafe.plan_tier = cafe_request.requested_plan_tier
        cafe.plan_expires_at = trial_expires_at() if cafe_request.requested_plan_tier == 'trial' else paid_expires_at()
        cafe.is_active = True
    cafe_request.status = CafeRequestStatus.approved
    cafe_request.reviewed_by = current_user.id
    cafe_request.reviewed_at = utc_now()
    cafe_request.admin_message = payload.message

    # Auto-create tables if requested
    if cafe_request.table_count and cafe_request.table_count > 0:
        for i in range(1, cafe_request.table_count + 1):
            db.add(Table(
                cafe_id=cafe.id,
                name=f"Table {i}",
                capacity=4,
                qr_token=secrets.token_hex(16),
            ))

    await write_audit_log(
        db,
        request=request,
        action="cafe.request_approved",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
        new_value={"cafe_id": str(cafe.id), "owner_user_id": str(owner.id), "message": payload.message},
    )
    await db.commit()

    login_url = f"{get_public_frontend_origin(settings, request=request)}/cafe/{admin_login_token}"
    fire_and_forget(
        send_cafe_approval_email(
            to_email=cafe_request.owner_email,
            owner_name=cafe_request.owner_name,
            cafe_name=cafe_request.cafe_name,
            login_url=login_url,
            admin_login_token=admin_login_token,
            login_email=cafe_request.owner_email,
            temporary_password=payload.temp_password,
            admin_message=payload.message,
        )
    )

    return CafeRegisterResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=cafe.slug,
        admin_login_token=admin_login_token,
        login_url=f"/cafe/{admin_login_token}",
        owner_user_id=owner.id,
        message="Cafe approved and owner notified by email.",
    )


@router.patch("/cafe-requests/{request_id}/reject", status_code=status.HTTP_200_OK)
async def reject_cafe_request(
    request: Request,
    request_id: uuid.UUID,
    payload: CafeRejectRequest | None = Body(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> dict[str, str]:
    cafe_request = await db.get(CafeRequest, request_id)
    if not cafe_request or cafe_request.status != CafeRequestStatus.pending:
        raise HTTPException(
            status_code=404,
            detail={"code": "REQUEST_NOT_FOUND", "message": "Request not found or already processed."},
        )
    cafe_request.status = CafeRequestStatus.rejected
    cafe_request.reviewed_by = current_user.id
    cafe_request.reviewed_at = utc_now()
    message = payload.message if payload else None
    cafe_request.admin_message = message
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_rejected",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
        new_value={"message": message} if message else None,
    )
    await db.commit()
    fire_and_forget(
        send_cafe_rejection_email(
            to_email=cafe_request.owner_email,
            owner_name=cafe_request.owner_name,
            cafe_name=cafe_request.cafe_name,
            admin_message=message,
        )
    )
    return {"message": "Request rejected."}


@router.get("/users")
async def list_platform_users(
    role: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> list[dict]:
    query = (
        select(User, Cafe.name.label("cafe_name"))
        .outerjoin(Cafe, User.cafe_id == Cafe.id)
        .order_by(User.created_at.desc())
    )
    if role:
        try:
            query = query.where(User.role == UserRole(role))
        except ValueError:
            pass
    if search:
        pattern = f"%{search.strip()}%"
        query = query.where(or_(User.name.ilike(pattern), User.email.ilike(pattern)))
    rows = (await db.execute(query.limit(500))).all()
    return [
        {
            "id": str(user.id),
            "name": user.name,
            "email": user.email,
            "role": user.role.value,
            "is_active": user.is_active,
            "cafe_name": cafe_name,
            "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
            "created_at": user.created_at.isoformat(),
        }
        for user, cafe_name in rows
    ]

@router.patch("/users/{user_id}/toggle", status_code=status.HTTP_200_OK)
async def toggle_user_active(
    request: Request,
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> dict:
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail={"code": "BAD_REQUEST", "message": "Cannot toggle your own account."})
    target_user = await db.get(User, user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "User not found."})
    target_user.is_active = not target_user.is_active
    await write_audit_log(
        db, request=request,
        action="user.toggled_active" if target_user.is_active else "user.toggled_inactive",
        status=AuditStatus.success, actor=current_user, resource_type="user", resource_id=str(user_id),
        new_value={"is_active": target_user.is_active},
    )
    await db.commit()
    return {"is_active": target_user.is_active}


@router.get("/analytics")
async def platform_analytics(
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> dict:
    cutoff = date_from if date_from else utc_now() - timedelta(days=30)
    end_cutoff = date_to if date_to else utc_now()

    daily_rows = (
        await db.execute(
            select(
                cast(Order.created_at, Date).label("day"),
                func.count(Order.id).label("orders"),
                func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
            )
            .where(
                Order.created_at >= cutoff,
                Order.created_at <= end_cutoff,
                Order.status.in_(PAID_STATUSES)
            )
            .group_by(cast(Order.created_at, Date))
            .order_by(cast(Order.created_at, Date))
        )
    ).all()

    order_stats_sq = (
        select(
            Order.cafe_id.label("cafe_id"),
            func.count(Order.id).label("orders"),
            func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
            func.coalesce(func.avg(Order.grand_total), 0).label("avg_order_value"),
        )
        .where(
            Order.status.in_(PAID_STATUSES),
            Order.created_at >= cutoff,
            Order.created_at <= end_cutoff
        )
        .group_by(Order.cafe_id)
        .subquery()
    )
    customer_counts_sq = (
        select(Customer.cafe_id.label("cafe_id"), func.count(Customer.id).label("customers"))
        .group_by(Customer.cafe_id)
        .subquery()
    )
    table_counts_sq = (
        select(Table.cafe_id.label("cafe_id"), func.count(Table.id).label("tables"))
        .group_by(Table.cafe_id)
        .subquery()
    )
    menu_counts_sq = (
        select(MenuItem.cafe_id.label("cafe_id"), func.count(MenuItem.id).label("menu_items"))
        .group_by(MenuItem.cafe_id)
        .subquery()
    )

    # All-time platform aggregates (or within range if requested)
    agg_row = (
        await db.execute(
            select(
                func.coalesce(func.sum(Order.grand_total), 0),
                func.count(Order.id),
                func.coalesce(func.avg(Order.grand_total), 0),
            ).where(
                Order.status.in_(PAID_STATUSES),
                Order.created_at >= cutoff,
                Order.created_at <= end_cutoff
            )
        )
    ).one()

    cafe_count = (await db.execute(select(func.count(Cafe.id)))).scalar() or 0
    active_cafe_count = (await db.execute(select(func.count(Cafe.id)).where(Cafe.is_active == True))).scalar() or 0  # noqa: E712

    role_rows = (
        await db.execute(
            select(User.role, func.count(User.id))
            .group_by(User.role)
        )
    ).all()

    total_users = sum(count for _, count in role_rows)
    total_revenue = float(agg_row[0] or 0)
    total_orders = int(agg_row[1] or 0)
    avg_order_value = float(agg_row[2] or 0)
    avg_revenue_per_cafe = (total_revenue / cafe_count) if cafe_count else 0.0
    avg_orders_per_cafe = (total_orders / cafe_count) if cafe_count else 0.0

    cafe_rows = (
        await db.execute(
            select(
                Cafe.id,
                Cafe.name,
                Cafe.is_active,
                Cafe.plan_tier,
                func.coalesce(order_stats_sq.c.orders, 0),
                func.coalesce(order_stats_sq.c.revenue, 0),
                func.coalesce(order_stats_sq.c.avg_order_value, 0),
                func.coalesce(customer_counts_sq.c.customers, 0),
                func.coalesce(table_counts_sq.c.tables, 0),
                func.coalesce(menu_counts_sq.c.menu_items, 0),
            )
            .outerjoin(order_stats_sq, order_stats_sq.c.cafe_id == Cafe.id)
            .outerjoin(customer_counts_sq, customer_counts_sq.c.cafe_id == Cafe.id)
            .outerjoin(table_counts_sq, table_counts_sq.c.cafe_id == Cafe.id)
            .outerjoin(menu_counts_sq, menu_counts_sq.c.cafe_id == Cafe.id)
            .order_by(func.coalesce(order_stats_sq.c.revenue, 0).desc(), Cafe.name.asc())
        )
    ).all()

    cafe_comparison = []
    for index, row in enumerate(cafe_rows, start=1):
        revenue = float(row[5] or 0)
        orders = int(row[4] or 0)
        cafe_comparison.append({
            "rank": index,
            "id": str(row[0]),
            "name": row[1],
            "is_active": bool(row[2]),
            "plan_tier": row[3],
            "orders": orders,
            "revenue": revenue,
            "avg_order_value": float(row[6] or 0),
            "customers": int(row[7] or 0),
            "tables": int(row[8] or 0),
            "menu_items": int(row[9] or 0),
            "revenue_share_pct": round((revenue / total_revenue * 100) if total_revenue else 0, 2),
            "orders_share_pct": round((orders / total_orders * 100) if total_orders else 0, 2),
            "revenue_vs_platform_avg_pct": round(((revenue - avg_revenue_per_cafe) / avg_revenue_per_cafe * 100) if avg_revenue_per_cafe else 0, 2),
            "orders_vs_platform_avg_pct": round(((orders - avg_orders_per_cafe) / avg_orders_per_cafe * 100) if avg_orders_per_cafe else 0, 2),
        })

    return {
        "daily_trend": [
            {"day": str(row.day), "orders": row.orders, "revenue": float(row.revenue)}
            for row in daily_rows
        ],
        "total_cafes": cafe_count,
        "active_cafes": active_cafe_count,
        "total_users": total_users,
        "users_by_role": {role.value: count for role, count in role_rows},
        "total_revenue": total_revenue,
        "total_orders": total_orders,
        "avg_order_value": avg_order_value,
        "avg_revenue_per_cafe": avg_revenue_per_cafe,
        "avg_orders_per_cafe": avg_orders_per_cafe,
        "cafe_comparison": cafe_comparison,
    }


class CafeListItem(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    is_active: bool
    admin_login_token: str
    owner_email: str | None = None
    owner_name: str | None = None
    user_count: int = 0
    table_count: int = 0
    branch_count: int = 0
    plan_tier: str = "trial"
    plan_expires_at: datetime | None = None
    days_remaining: int | None = None
    max_tables: int | None = None
    max_branches: int | None = None
    allow_translation: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class PlatformCafeBranch(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    is_active: bool
    address: str | None = None
    table_count: int = 0
    max_tables: int | None = None
    created_at: datetime


class CafeDetail(CafeListItem):
    branches: list[PlatformCafeBranch] = Field(default_factory=list)


@router.get("/cafes", response_model=list[CafeListItem])
async def list_cafes(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> list[dict]:
    user_count_subq = select(func.count(User.id)).where(User.cafe_id == Cafe.id).correlate(Cafe).scalar_subquery()
    table_count_subq = select(func.count(Table.id)).where(Table.cafe_id == Cafe.id).correlate(Cafe).scalar_subquery()
    brand_cafe = aliased(Cafe)
    branch_count_subq = select(func.count(brand_cafe.id)).where(brand_cafe.brand_id == Cafe.brand_id).correlate(Cafe).scalar_subquery()
    rows = (await db.execute(
        select(Cafe, User.email, User.name, user_count_subq, table_count_subq, branch_count_subq, CafeBrand.max_branches)
        .outerjoin(User, (User.cafe_id == Cafe.id) & (User.role == UserRole.cafe_owner))
        .outerjoin(CafeBrand, CafeBrand.id == Cafe.brand_id)
        .order_by(Cafe.created_at.desc())
    )).all()
    changed = False
    for cafe, _, _, _, _, _, _ in rows:
        was_active = cafe.is_active
        sync_plan_status(cafe)
        changed = changed or was_active != cafe.is_active
    if changed:
        await db.commit()

    return [
        CafeListItem(
            id=cafe.id,
            name=cafe.name,
            slug=cafe.slug,
            is_active=cafe.is_active,
            admin_login_token=cafe.admin_login_token,
            owner_email=owner_email,
            owner_name=owner_name,
            user_count=user_count,
            table_count=table_count,
            branch_count=branch_count,
            plan_tier=cafe.plan_tier,
            plan_expires_at=cafe.plan_expires_at,
            days_remaining=days_remaining(cafe.plan_expires_at),
            max_tables=cafe.max_tables,
            max_branches=max_branches,
            allow_translation=cafe.allow_translation,
            created_at=cafe.created_at,
        )
        for cafe, owner_email, owner_name, user_count, table_count, branch_count, max_branches in rows
    ]


class CafeRechargeRequest(BaseModel):
    days: int = 0  # 0 = tier change only; > 0 = extend expiry
    tier: str | None = None


class CafeLimitsUpdate(BaseModel):
    max_tables: int | None = None
    max_branches: int | None = None
    allow_translation: bool | None = None


@router.post("/cafes/{cafe_id}/recharge", response_model=CafeListItem)
async def recharge_cafe(
    request: Request,
    cafe_id: uuid.UUID,
    payload: CafeRechargeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> CafeListItem:
    if payload.days < 0 or payload.days > 3650:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Days must be between 0 and 3650."})
    if payload.days == 0 and not payload.tier:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Provide at least a tier or days > 0."})
    tier = payload.tier.lower().strip() if payload.tier else None
    if tier and tier not in PLAN_TIERS:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Tier must be 'trial' or 'subscribed'."})

    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})

    old_value = {
        "plan_tier": cafe.plan_tier,
        "plan_expires_at": cafe.plan_expires_at.isoformat() if cafe.plan_expires_at else None,
        "is_active": cafe.is_active,
    }
    extend_plan(cafe, payload.days, tier)
    await write_audit_log(
        db,
        request=request,
        action="cafe.recharged" if payload.days > 0 else "cafe.plan_tier_changed",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe",
        resource_id=str(cafe_id),
        old_value=old_value,
        new_value={
            "days": payload.days,
            "plan_tier": cafe.plan_tier,
            "plan_expires_at": cafe.plan_expires_at.isoformat() if cafe.plan_expires_at else None,
            "is_active": cafe.is_active,
        },
    )
    await db.commit()
    await db.refresh(cafe)
    owner = await db.scalar(select(User).where(User.cafe_id == cafe_id, User.role == UserRole.cafe_owner))
    user_count = await db.scalar(select(func.count(User.id)).where(User.cafe_id == cafe_id)) or 0
    table_count = await db.scalar(select(func.count(Table.id)).where(Table.cafe_id == cafe_id)) or 0
    branch_count = await db.scalar(select(func.count(Cafe.id)).where(Cafe.brand_id == cafe.brand_id)) or 0
    max_branches = await db.scalar(select(CafeBrand.max_branches).where(CafeBrand.id == cafe.brand_id))
    return CafeListItem(
        id=cafe.id,
        name=cafe.name,
        slug=cafe.slug,
        is_active=cafe.is_active,
        admin_login_token=cafe.admin_login_token,
        owner_email=owner.email if owner else None,
        owner_name=owner.name if owner else None,
        user_count=user_count,
        table_count=table_count,
        branch_count=branch_count,
        plan_tier=cafe.plan_tier,
        plan_expires_at=cafe.plan_expires_at,
        days_remaining=days_remaining(cafe.plan_expires_at),
        max_tables=cafe.max_tables,
        max_branches=max_branches,
        allow_translation=cafe.allow_translation,
        created_at=cafe.created_at,
    )


@router.patch("/cafes/{cafe_id}/limits", response_model=CafeListItem)
async def set_cafe_limits(
    request: Request,
    cafe_id: uuid.UUID,
    payload: CafeLimitsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> CafeListItem:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})
    brand = await db.get(CafeBrand, cafe.brand_id)
    fields_set = payload.model_fields_set
    if "max_tables" in fields_set and payload.max_tables is not None and payload.max_tables < 1:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "max_tables must be at least 1."})
    if "max_branches" in fields_set and payload.max_branches is not None and payload.max_branches < 1:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "max_branches must be at least 1."})

    old_value = {
        "max_tables": cafe.max_tables,
        "max_branches": brand.max_branches if brand else None,
        "allow_translation": cafe.allow_translation,
    }
    if "max_tables" in fields_set:
        cafe.max_tables = payload.max_tables
    if brand and "max_branches" in fields_set:
        brand.max_branches = payload.max_branches
    if "allow_translation" in fields_set and payload.allow_translation is not None:
        cafe.allow_translation = payload.allow_translation
    await write_audit_log(
        db,
        request=request,
        action="cafe.limits_updated",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe",
        resource_id=str(cafe_id),
        old_value=old_value,
        new_value={
            "max_tables": cafe.max_tables,
            "max_branches": brand.max_branches if brand else None,
            "allow_translation": cafe.allow_translation,
        },
    )
    # Write a separate, dedicated audit log entry when the translation toggle changes.
    if payload.allow_translation is not None and payload.allow_translation != old_value["allow_translation"]:
        await write_audit_log(
            db,
            request=request,
            action="cafe_translation_toggled",
            status=AuditStatus.success,
            actor=current_user,
            resource_type="cafe",
            resource_id=str(cafe_id),
            old_value={"allow_translation": old_value["allow_translation"]},
            new_value={"allow_translation": cafe.allow_translation},
        )
    await db.commit()
    await db.refresh(cafe)
    if brand:
        await db.refresh(brand)
    owner = await db.scalar(select(User).where(User.cafe_id == cafe_id, User.role == UserRole.cafe_owner))
    user_count = await db.scalar(select(func.count(User.id)).where(User.cafe_id == cafe_id)) or 0
    table_count = await db.scalar(select(func.count(Table.id)).where(Table.cafe_id == cafe_id)) or 0
    branch_count = await db.scalar(select(func.count(Cafe.id)).where(Cafe.brand_id == cafe.brand_id)) or 0
    return CafeListItem(
        id=cafe.id,
        name=cafe.name,
        slug=cafe.slug,
        is_active=cafe.is_active,
        admin_login_token=cafe.admin_login_token,
        owner_email=owner.email if owner else None,
        owner_name=owner.name if owner else None,
        user_count=user_count,
        table_count=table_count,
        branch_count=branch_count,
        plan_tier=cafe.plan_tier,
        plan_expires_at=cafe.plan_expires_at,
        days_remaining=days_remaining(cafe.plan_expires_at),
        max_tables=cafe.max_tables,
        max_branches=brand.max_branches if brand else None,
        allow_translation=cafe.allow_translation,
        created_at=cafe.created_at,
    )


@router.patch("/cafes/{cafe_id}/toggle", status_code=status.HTTP_200_OK)
async def toggle_cafe_active(
    request: Request,
    cafe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> dict:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})
    cafe.is_active = not cafe.is_active
    await write_audit_log(
        db, request=request,
        action="cafe.toggled_active" if cafe.is_active else "cafe.toggled_inactive",
        status=AuditStatus.success, actor=current_user, resource_type="cafe", resource_id=str(cafe_id),
        new_value={"is_active": cafe.is_active},
    )
    await db.commit()
    return {"is_active": cafe.is_active}


@router.post("/cafes/{cafe_id}/resend-welcome", status_code=status.HTTP_200_OK)
async def resend_welcome_email(
    request: Request,
    cafe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
    settings: Settings = Depends(get_settings),
) -> dict:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})
    owner = await db.scalar(select(User).where(User.cafe_id == cafe_id, User.role == UserRole.cafe_owner))
    if not owner:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe owner not found."})
    login_url = f"{get_public_frontend_origin(settings, request=request)}/cafe/{cafe.admin_login_token}"
    fire_and_forget(
        send_cafe_approval_email(
            to_email=owner.email,
            owner_name=owner.name,
            cafe_name=cafe.name,
            login_url=login_url,
            admin_login_token=cafe.admin_login_token,
            login_email=owner.email,
            temporary_password=None,
            admin_message=None,
        )
    )
    return {"message": "Welcome email queued."}


@router.get("/cafes/{cafe_id}", response_model=CafeDetail)
async def get_cafe_detail(
    cafe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> CafeDetail:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})
    brand = await db.get(CafeBrand, cafe.brand_id)
    owner = await db.get(User, brand.owner_user_id) if brand and brand.owner_user_id else None
    if not owner:
        owner = await db.scalar(select(User).where(User.cafe_id == cafe_id, User.role == UserRole.cafe_owner))
    user_count = await db.scalar(select(func.count(User.id)).where(User.cafe_id == cafe_id)) or 0
    table_count = await db.scalar(select(func.count(Table.id)).where(Table.cafe_id == cafe_id)) or 0
    branch_table_count = (
        select(func.count(Table.id))
        .where(Table.cafe_id == Cafe.id)
        .correlate(Cafe)
        .scalar_subquery()
    )
    branch_rows = (
        await db.execute(
            select(Cafe, CafeSettings.address, branch_table_count)
            .outerjoin(CafeSettings, CafeSettings.cafe_id == Cafe.id)
            .where(Cafe.brand_id == cafe.brand_id)
            .order_by(Cafe.created_at)
        )
    ).all()
    sync_plan_status(cafe)
    await db.commit()
    return CafeDetail(
        id=cafe.id,
        name=cafe.name,
        slug=cafe.slug,
        is_active=cafe.is_active,
        admin_login_token=cafe.admin_login_token,
        owner_email=owner.email if owner else None,
        owner_name=owner.name if owner else None,
        user_count=user_count,
        table_count=table_count,
        branch_count=len(branch_rows),
        plan_tier=cafe.plan_tier,
        plan_expires_at=cafe.plan_expires_at,
        days_remaining=days_remaining(cafe.plan_expires_at),
        max_tables=cafe.max_tables,
        max_branches=brand.max_branches if brand else None,
        allow_translation=cafe.allow_translation,
        created_at=cafe.created_at,
        branches=[
            PlatformCafeBranch(
                id=branch.id,
                name=branch.name,
                slug=branch.slug,
                is_active=branch.is_active,
                address=address,
                table_count=branch_tables,
                max_tables=branch.max_tables,
                created_at=branch.created_at,
            )
            for branch, address, branch_tables in branch_rows
        ],
    )


@router.get("/cafes/{cafe_id}/stats")
async def get_cafe_stats(
    cafe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> dict:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Cafe not found."})

    agg = (await db.execute(
        select(
            func.count(Order.id),
            func.coalesce(func.sum(Order.grand_total), 0),
        ).where(Order.cafe_id == cafe_id, Order.status.in_(PAID_STATUSES))
    )).one()

    menu_count = await db.scalar(select(func.count(MenuItem.id)).where(MenuItem.cafe_id == cafe_id)) or 0
    table_count = await db.scalar(select(func.count(Table.id)).where(Table.cafe_id == cafe_id)) or 0
    customer_count = await db.scalar(select(func.count(Customer.id)).where(Customer.cafe_id == cafe_id)) or 0
    category_count = await db.scalar(select(func.count(Category.id)).where(Category.cafe_id == cafe_id)) or 0

    return {
        "total_orders": agg[0],
        "total_revenue": float(agg[1]),
        "menu_items_count": menu_count,
        "categories_count": category_count,
        "tables_count": table_count,
        "customers_count": customer_count,
    }


@router.get("/audit-logs")
async def list_platform_audit_logs(
    action: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=60, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> list[dict]:
    from app.models.domain import AuditLog
    query = (
        select(AuditLog, User.name.label("actor_name"), User.email.label("actor_email"))
        .outerjoin(User, AuditLog.actor_id == User.id)
        .order_by(AuditLog.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    if action:
        query = query.where(AuditLog.action == action)
    rows = (await db.execute(query)).all()
    return [
        {
            "id": str(log.id),
            "actor_id": str(log.actor_id) if log.actor_id else None,
            "actor_name": actor_name,
            "actor_email": actor_email,
            "actor_role": log.actor_role,
            "actor_ip": log.actor_ip,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "old_value": log.old_value,
            "new_value": log.new_value,
            "status": log.status.value,
            "created_at": log.created_at.isoformat(),
        }
        for log, actor_name, actor_email in rows
    ]


@router.delete("/cafes/{cafe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cafe(
    request: Request,
    cafe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> None:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        raise HTTPException(
            status_code=404,
            detail={"code": "NOT_FOUND", "message": "Cafe not found."},
        )

    cafe_name = cafe.name

    order_ids = (await db.execute(select(Order.id).where(Order.cafe_id == cafe_id))).scalars().all()
    if order_ids:
        await db.execute(delete(OrderItem).where(OrderItem.order_id.in_(order_ids)))
    await db.execute(delete(Review).where(Review.cafe_id == cafe_id))
    await db.execute(delete(Inventory).where(Inventory.cafe_id == cafe_id))
    await db.execute(delete(MenuItem).where(MenuItem.cafe_id == cafe_id))
    await db.execute(delete(Category).where(Category.cafe_id == cafe_id))
    await db.execute(delete(Table).where(Table.cafe_id == cafe_id))
    customer_ids = (await db.execute(select(Customer.id).where(Customer.cafe_id == cafe_id))).scalars().all()
    if customer_ids:
        from app.models.domain import KhataTransaction
        await db.execute(delete(KhataTransaction).where(KhataTransaction.customer_id.in_(customer_ids)))
    await db.execute(delete(Customer).where(Customer.cafe_id == cafe_id))
    await db.execute(delete(Discount).where(Discount.cafe_id == cafe_id))
    if order_ids:
        await db.execute(delete(Order).where(Order.cafe_id == cafe_id))
    await db.execute(delete(User).where(User.cafe_id == cafe_id))
    await db.execute(delete(CafeSettings).where(CafeSettings.cafe_id == cafe_id))
    await db.delete(cafe)

    await write_audit_log(
        db, request=request, action="cafe.deleted", status=AuditStatus.success,
        actor=current_user, resource_type="cafe", resource_id=str(cafe_id),
        old_value={"name": cafe_name},
    )
    await db.commit()
