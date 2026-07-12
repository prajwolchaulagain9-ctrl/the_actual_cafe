import secrets
import uuid
from datetime import datetime, time, timedelta, UTC
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from redis.asyncio import Redis
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import CAFE_STAFF_ROLES, STAFF_MANAGED_ROLES, hash_password, hash_token, require_cafe_manager, require_cafe_owner, require_staff, user_has_role, user_is_platform_admin
from app.models.domain import AuditLog, AuditStatus, Order, OrderItem, OrderStatus, PaymentStatus, User, UserRole
from app.schemas.admin import CustomerCrmOrderResponse, StaffAnalyticsPermission, StaffCreate, StaffCreateResponse, StaffHandoffNoteCreate, StaffHandoffNoteResponse, StaffResponse, StaffShiftSummaryResponse, StaffUpdate
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/staff", tags=["staff"])


def _today_window() -> tuple[datetime, datetime]:
    now = datetime.now(UTC)
    start = datetime.combine(now.date(), time.min, tzinfo=UTC)
    return start, now




@router.get("", response_model=list[StaffResponse])
async def list_staff(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_cafe_manager)) -> list[User]:
    cafe_id = user.cafe_id
    query = select(User).where(User.role != UserRole.customer, User.cafe_id == cafe_id).order_by(User.name)
    if not user_is_platform_admin(user):
        query = query.where(User.role.in_(list(CAFE_STAFF_ROLES)))
    return (await db.execute(query)).scalars().all()


@router.get("/shift-summary", response_model=StaffShiftSummaryResponse)
async def get_shift_summary(request: Request, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> StaffShiftSummaryResponse:
    start, end = _today_window()
    totals = (
        await db.execute(
            select(
                func.count(Order.id),
                func.count(Order.id).filter(Order.status == OrderStatus.completed),
                func.count(Order.id).filter(Order.status.in_([OrderStatus.pending, OrderStatus.confirmed])),
                func.count(Order.id).filter(Order.status == OrderStatus.ready),
                func.count(Order.id).filter(Order.status == OrderStatus.preparing),
                func.coalesce(func.sum(Order.grand_total).filter(Order.payment_status == PaymentStatus.paid), 0),
                func.coalesce(func.avg(Order.grand_total).filter(Order.payment_status == PaymentStatus.paid), 0),
            )
            .where(Order.cafe_id == user.cafe_id, Order.created_at >= start, Order.created_at <= end)
        )
    ).one()

    latest_order_rows = (
        await db.execute(
            select(
                Order.id,
                Order.created_at,
                Order.grand_total,
                Order.status,
                Order.payment_status,
                func.count(OrderItem.id).label("item_count"),
            )
            .outerjoin(OrderItem, OrderItem.order_id == Order.id)
            .where(Order.cafe_id == user.cafe_id, Order.created_at >= start, Order.created_at <= end)
            .group_by(Order.id)
            .order_by(Order.created_at.desc())
            .limit(5)
        )
    ).all()
    latest_orders = [
        CustomerCrmOrderResponse(
            id=row.id,
            created_at=row.created_at,
            grand_total=row.grand_total,
            status=row.status.value,
            payment_status=row.payment_status.value,
            item_count=int(row.item_count or 0),
        )
        for row in latest_order_rows
    ]

    notes_rows = (
        await db.execute(
            select(AuditLog.new_value, AuditLog.created_at, User.name, AuditLog.actor_role)
            .outerjoin(User, User.id == AuditLog.actor_id)
            .where(
                AuditLog.resource_type == "shift_handoff",
                AuditLog.resource_id == str(user.cafe_id),
                AuditLog.action == "staff.handoff_note_created",
                AuditLog.status == AuditStatus.success,
            )
            .order_by(AuditLog.created_at.desc())
            .limit(6)
        )
    ).all()
    notes = [
        StaffHandoffNoteResponse(
            actor_name=row.name,
            actor_role=row.actor_role,
            note=((row.new_value or {}).get("note") if isinstance(row.new_value, dict) else "") or "",
            created_at=row.created_at,
        )
        for row in notes_rows
    ]

    return StaffShiftSummaryResponse(
        today_orders=int(totals[0] or 0),
        completed_orders=int(totals[1] or 0),
        pending_orders=int(totals[2] or 0),
        ready_orders=int(totals[3] or 0),
        preparing_orders=int(totals[4] or 0),
        today_revenue=Decimal(str(totals[5] or '0.00')),
        average_ticket=Decimal(str(totals[6] or '0.00')),
        latest_orders=latest_orders,
        notes=notes,
    )


@router.post("/handoff-notes", response_model=StaffShiftSummaryResponse)
async def create_handoff_note(request: Request, payload: StaffHandoffNoteCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_staff)) -> StaffShiftSummaryResponse:
    await write_audit_log(
        db,
        request=request,
        action="staff.handoff_note_created",
        status=AuditStatus.success,
        actor=user,
        resource_type="shift_handoff",
        resource_id=str(user.cafe_id),
        new_value={"note": payload.note},
    )
    await db.commit()
    return await get_shift_summary(request, db, user)


@router.post("", response_model=StaffCreateResponse)
async def create_staff(
    request: Request,
    payload: StaffCreate,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    admin: User = Depends(require_cafe_manager),
) -> StaffCreateResponse:
    if payload.role in {UserRole.platform_admin, UserRole.cafe_owner}:
        if not user_is_platform_admin(admin):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    elif payload.role in {UserRole.admin, UserRole.branch_admin}:
        if admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    elif payload.role not in STAFF_MANAGED_ROLES:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Use customer registration for customer accounts."})

    # Generate sequential staff_id within this cafe (S001, S002, ...)
    existing_count = await db.scalar(
        select(func.count(User.id)).where(
            User.cafe_id == admin.cafe_id,
            User.staff_id.isnot(None),
        )
    ) or 0
    staff_id = f"S{existing_count + 1:03d}"

    # Internal email — never shown to staff, used only for auth lookup
    internal_email = f"{staff_id}-{str(admin.cafe_id)[:8]}@staff.internal"

    staff = User(
        name=payload.username,
        email=internal_email,
        staff_id=staff_id,
        role=payload.role,
        password_hash=hash_password(payload.password),
        is_active=True,
        cafe_id=admin.cafe_id,
    )
    db.add(staff)
    await db.flush()
    await write_audit_log(db, request=request, action="staff.created", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return StaffCreateResponse(staff=StaffResponse.model_validate(staff))


@router.put("/{staff_id}", response_model=StaffResponse)
async def update_staff(staff_id: uuid.UUID, request: Request, payload: StaffUpdate, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff or (staff.cafe_id != admin.cafe_id and not user_is_platform_admin(admin)):
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if (
        staff.id != admin.id
        and user_has_role(staff, frozenset({UserRole.cafe_owner, UserRole.admin}))
        and admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}
    ):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    values = payload.model_dump(exclude_unset=True)
    if "role" in values:
        new_role = values["role"]
        if new_role in {UserRole.platform_admin, UserRole.cafe_owner} and not user_is_platform_admin(admin):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
        if new_role in {UserRole.admin, UserRole.branch_admin} and admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    for key, value in values.items():
        setattr(staff, key, value)
    await write_audit_log(db, request=request, action="staff.updated", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.patch("/{staff_id}/deactivate", response_model=StaffResponse)
async def deactivate_staff(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff or staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if staff.id == admin.id:
        raise HTTPException(status_code=422, detail={"code": "CANNOT_DEACTIVATE_SELF", "message": "You cannot deactivate yourself."})
    staff.is_active = False
    await write_audit_log(db, request=request, action="staff.deactivated", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.patch("/{staff_id}/unlock", response_model=StaffResponse)
async def unlock_staff(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff or staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    staff.failed_login_attempts = 0
    staff.locked_until = None
    await write_audit_log(db, request=request, action="auth.account_unlocked", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.patch("/{staff_id}/analytics-permission", response_model=StaffResponse)
async def toggle_analytics_permission(staff_id: uuid.UUID, payload: StaffAnalyticsPermission, request: Request, db: AsyncSession = Depends(get_db), owner: User = Depends(require_cafe_owner)) -> User:
    staff = await db.get(User, staff_id)
    if not staff or staff.cafe_id != owner.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if staff.role != UserRole.admin:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Analytics permission can only be set for admin users."})
    staff.can_view_analytics = payload.can_view_analytics
    await write_audit_log(db, request=request, action="staff.analytics_permission_updated", status=AuditStatus.success, actor=owner, resource_type="user", resource_id=str(staff.id), new_value={"can_view_analytics": payload.can_view_analytics})
    await db.commit()
    await db.refresh(staff)
    return staff


@router.post("/{staff_id}/reset-password")
async def reset_staff_password(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), redis: Redis = Depends(get_redis), admin: User = Depends(require_cafe_manager)) -> dict[str, str]:
    staff = await db.get(User, staff_id)
    if not staff or staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    setup_token = secrets.token_hex(16)
    await redis.set(f"setup-token:{sanitize_redis_value(hash_token(setup_token))}", str(staff.id), ex=24 * 60 * 60)
    await write_audit_log(db, request=request, action="staff.password_reset_issued", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    return {"setup_link": f"/auth/setup-password?token={setup_token}"}
