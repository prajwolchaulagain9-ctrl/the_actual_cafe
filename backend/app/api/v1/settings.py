import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import resolve_cafe_for_user
from app.core.crypto import encrypt_value, mask_last4
from app.core.database import get_db
from app.core.security import require_cafe_manager, verify_password
from app.models.domain import AuditStatus, CafeSettings, User
from app.schemas.admin import SettingsResponse, SettingsUpdate
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/settings", tags=["settings"])


def settings_response(settings: CafeSettings) -> SettingsResponse:
    return SettingsResponse(
        id=settings.id,
        cafe_id=settings.cafe_id,
        cafe_name=settings.cafe_name,
        cafe_name_ne=settings.cafe_name_ne,
        address=settings.address,
        phone=settings.phone,
        email=settings.email,
        pan_number=mask_last4(settings.pan_number),
        vat_percentage=settings.vat_percentage,
        currency=settings.currency,
        receipt_footer_en=settings.receipt_footer_en,
        receipt_footer_ne=settings.receipt_footer_ne,
        logo_url=settings.logo_url,
        timezone=settings.timezone,
        esewa_id=mask_last4(settings.esewa_id),
        khalti_public_key=mask_last4(settings.khalti_public_key),
    )


@router.get("", response_model=SettingsResponse)
async def get_settings_route(cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), user: User = Depends(require_cafe_manager)) -> SettingsResponse:
    resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    from sqlalchemy import select

    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == resolved_cafe_id))).scalar_one_or_none()
    if not settings:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    return settings_response(settings)


@router.put("", response_model=SettingsResponse)
async def update_settings(
    payload: SettingsUpdate,
    request: Request,
    x_admin_password: str | None = Header(default=None, alias="X-Admin-Password"),
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),
) -> SettingsResponse:
    if not x_admin_password or not verify_password(x_admin_password, admin.password_hash):
        raise HTTPException(status_code=403, detail={"code": "ELEVATED_CONFIRMATION_REQUIRED", "message": "You don't have permission to do this."})
    cafe_id = await resolve_cafe_for_user(db, admin, payload.cafe_id)
    from sqlalchemy import select

    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == cafe_id))).scalar_one_or_none()
    if not settings:
        settings = CafeSettings(cafe_id=cafe_id, cafe_name=payload.cafe_name)
        db.add(settings)
    old_value = settings_response(settings).model_dump(mode="json") if settings.cafe_name else None
    for key, value in payload.model_dump(exclude={"cafe_id", "pan_number", "esewa_id", "khalti_public_key"}).items():
        setattr(settings, key, value)
    if payload.pan_number is not None:
        settings.pan_number = encrypt_value(payload.pan_number)
    if payload.esewa_id is not None:
        settings.esewa_id = encrypt_value(payload.esewa_id)
    if payload.khalti_public_key is not None:
        settings.khalti_public_key = encrypt_value(payload.khalti_public_key)
    await write_audit_log(db, request=request, action="settings.updated", status=AuditStatus.success, actor=admin, resource_type="settings", resource_id="1", old_value=old_value, new_value=settings_response(settings).model_dump(mode="json"))
    await db.commit()
    await db.refresh(settings)
    return settings_response(settings)
