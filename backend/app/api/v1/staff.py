import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import hash_password, hash_token, require_cafe_manager, require_cafe_owner, user_is_platform_admin
from app.models.domain import AuditStatus, User, UserRole
from app.schemas.admin import StaffAnalyticsPermission, StaffCreate, StaffCreateResponse, StaffResponse, StaffUpdate
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("", response_model=list[StaffResponse])
async def list_staff(db: AsyncSession = Depends(get_db), user: User = Depends(require_cafe_manager)) -> list[User]:
    query = select(User).where(User.role != UserRole.customer, User.cafe_id == user.cafe_id).order_by(User.name)
    if not user_is_platform_admin(user):
        query = query.where(User.role.in_([UserRole.cafe_owner, UserRole.admin, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff, UserRole.cashier]))
    return (await db.execute(query)).scalars().all()


@router.post("", response_model=StaffCreateResponse)
async def create_staff(
    request: Request,
    payload: StaffCreate,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    admin: User = Depends(require_cafe_manager),
) -> StaffCreateResponse:
    exists = (await db.execute(select(User).where(User.email == payload.email))).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": "This already exists. Please check and try again."})
    if payload.role in {UserRole.platform_admin, UserRole.cafe_owner}:
        if not user_is_platform_admin(admin):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    elif payload.role == UserRole.admin:
        if admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}:
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    elif payload.role not in {UserRole.staff, UserRole.waiter, UserRole.kitchen_staff, UserRole.cashier}:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Use customer registration for customer accounts."})
    staff = User(name=payload.name, email=payload.email, phone=payload.phone, role=payload.role, password_hash=hash_password(payload.password), is_active=True, cafe_id=admin.cafe_id)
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
    # A cafe manager (admin) may not edit the owner or peer admins — only owners
    # and platform admins can. Self-edits are always allowed.
    if (
        staff.id != admin.id
        and staff.role in {UserRole.cafe_owner, UserRole.admin}
        and admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}
    ):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    values = payload.model_dump(exclude_unset=True)
    if "role" in values:
        new_role = values["role"]
        if new_role in {UserRole.platform_admin, UserRole.cafe_owner} and not user_is_platform_admin(admin):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
        if new_role == UserRole.admin and admin.role not in {UserRole.cafe_owner, UserRole.platform_admin}:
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
