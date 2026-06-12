import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import resolve_cafe_for_user
from app.core.database import get_db
from app.core.redis import get_redis, sanitize_redis_value
from app.core.security import hash_password, hash_token, require_cafe_manager, user_is_platform_admin
from app.models.domain import AuditStatus, User, UserRole
from app.schemas.admin import StaffCreate, StaffCreateResponse, StaffResponse, StaffUpdate
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("", response_model=list[StaffResponse])
async def list_staff(db: AsyncSession = Depends(get_db), user: User = Depends(require_cafe_manager)) -> list[User]:
    query = select(User).order_by(User.name)
    if not user_is_platform_admin(user):
        query = query.where(User.cafe_id == user.cafe_id, User.role.in_([UserRole.cafe_owner, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff]))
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
    if payload.role == UserRole.platform_admin or payload.role == UserRole.admin:
        if not user_is_platform_admin(admin):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
        cafe_id = None
    elif payload.role in {UserRole.cafe_owner, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff}:
        cafe_id = await resolve_cafe_for_user(db, admin, payload.cafe_id)
    else:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Use customer registration for customer accounts."})
    setup_token = secrets.token_hex(16)
    staff = User(name=payload.name, email=payload.email, phone=payload.phone, cafe_id=cafe_id, role=payload.role, password_hash=hash_password(secrets.token_urlsafe(32)), is_active=True)
    db.add(staff)
    await db.flush()
    await redis.set(f"setup-token:{sanitize_redis_value(hash_token(setup_token))}", str(staff.id), ex=24 * 60 * 60)
    await write_audit_log(db, request=request, action="staff.created", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return StaffCreateResponse(staff=StaffResponse.model_validate(staff), setup_link=f"/auth/setup-password?token={setup_token}")


@router.put("/{staff_id}", response_model=StaffResponse)
async def update_staff(staff_id: uuid.UUID, request: Request, payload: StaffUpdate, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if not user_is_platform_admin(admin) and staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    values = payload.model_dump(exclude_unset=True)
    if "role" in values and values["role"] in {UserRole.admin, UserRole.platform_admin} and not user_is_platform_admin(admin):
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    if "cafe_id" in values and values["cafe_id"] is not None:
        values["cafe_id"] = await resolve_cafe_for_user(db, admin, values["cafe_id"])
    for key, value in values.items():
        setattr(staff, key, value)
    await write_audit_log(db, request=request, action="staff.updated", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.patch("/{staff_id}/deactivate", response_model=StaffResponse)
async def deactivate_staff(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if not user_is_platform_admin(admin) and staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    staff.is_active = False
    await write_audit_log(db, request=request, action="staff.deactivated", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.patch("/{staff_id}/unlock", response_model=StaffResponse)
async def unlock_staff(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), admin: User = Depends(require_cafe_manager)) -> User:
    staff = await db.get(User, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if not user_is_platform_admin(admin) and staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    staff.failed_login_attempts = 0
    staff.locked_until = None
    await write_audit_log(db, request=request, action="auth.account_unlocked", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    await db.refresh(staff)
    return staff


@router.post("/{staff_id}/reset-password")
async def reset_staff_password(staff_id: uuid.UUID, request: Request, db: AsyncSession = Depends(get_db), redis: Redis = Depends(get_redis), admin: User = Depends(require_cafe_manager)) -> dict[str, str]:
    staff = await db.get(User, staff_id)
    if not staff:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if not user_is_platform_admin(admin) and staff.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "You don't have permission to do this."})
    setup_token = secrets.token_hex(16)
    await redis.set(f"setup-token:{sanitize_redis_value(hash_token(setup_token))}", str(staff.id), ex=24 * 60 * 60)
    await write_audit_log(db, request=request, action="staff.password_reset_issued", status=AuditStatus.success, actor=admin, resource_type="user", resource_id=str(staff.id))
    await db.commit()
    return {"setup_link": f"/auth/setup-password?token={setup_token}"}
