import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.cafes import create_cafe_owner_account
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import require_platform_admin
from app.models.domain import AuditStatus, CafeRequest, CafeRequestStatus, User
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
    fire_and_forget(send_cafe_approval_email(
        to_email=cafe_request.owner_email,
        owner_name=cafe_request.owner_name,
        cafe_name=cafe_request.cafe_name,
        login_url=login_url,
        admin_login_token=admin_login_token,
        login_email=cafe_request.owner_email,
        temporary_password=payload.temp_password,
    ))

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
