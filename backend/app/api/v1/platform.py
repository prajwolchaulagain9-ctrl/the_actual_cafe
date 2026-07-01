import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import Date, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.cafes import create_cafe_owner_account
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import require_platform_admin
from app.models.domain import AuditStatus, Cafe, CafeRequest, CafeRequestStatus, Order, User, UserRole
from app.schemas.cafes import CafeApproveRequest, CafeRegisterResponse, CafeRequestResponse
from app.services.email import send_cafe_approval_email
from app.utils.audit import write_audit_log
from app.utils.background import fire_and_forget

router = APIRouter(prefix="/platform", tags=["platform"])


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

    cafe, owner, admin_login_token = await create_cafe_owner_account(
        db,
        cafe_name=cafe_request.cafe_name,
        owner_name=cafe_request.owner_name,
        owner_email=cafe_request.owner_email,
        owner_password=payload.temp_password,
        owner_phone=cafe_request.owner_phone,
    )
    cafe_request.status = CafeRequestStatus.approved
    cafe_request.reviewed_by = current_user.id
    cafe_request.reviewed_at = datetime.now(timezone.utc)
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_approved",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
        new_value={"cafe_id": str(cafe.id), "owner_user_id": str(owner.id)},
    )
    await db.commit()

    login_url = f"{settings.frontend_url.rstrip('/')}/cafe/{admin_login_token}"
    fire_and_forget(
        send_cafe_approval_email(
            to_email=cafe_request.owner_email,
            owner_name=cafe_request.owner_name,
            cafe_name=cafe_request.cafe_name,
            login_url=login_url,
            admin_login_token=admin_login_token,
            login_email=cafe_request.owner_email,
            temporary_password=payload.temp_password,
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
    cafe_request.reviewed_at = datetime.now(timezone.utc)
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_rejected",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
    )
    await db.commit()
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


@router.get("/analytics")
async def platform_analytics(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> dict:
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)

    daily_rows = (
        await db.execute(
            select(
                cast(Order.created_at, Date).label("day"),
                func.count(Order.id).label("orders"),
                func.coalesce(func.sum(Order.grand_total), 0).label("revenue"),
            )
            .where(Order.created_at >= cutoff)
            .group_by(cast(Order.created_at, Date))
            .order_by(cast(Order.created_at, Date))
        )
    ).all()

    # All-time platform aggregates
    agg_row = (
        await db.execute(
            select(
                func.coalesce(func.sum(Order.grand_total), 0),
                func.count(Order.id),
                func.coalesce(func.avg(Order.grand_total), 0),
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

    return {
        "daily_trend": [
            {"day": str(row.day), "orders": row.orders, "revenue": float(row.revenue)}
            for row in daily_rows
        ],
        "total_cafes": cafe_count,
        "active_cafes": active_cafe_count,
        "total_users": total_users,
        "users_by_role": {role.value: count for role, count in role_rows},
        "total_revenue": float(agg_row[0]),
        "total_orders": agg_row[1],
        "avg_order_value": float(agg_row[2]),
    }
