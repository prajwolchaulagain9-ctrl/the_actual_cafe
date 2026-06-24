import re
import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import hash_password, remember_password, require_cafe_manager, require_platform_admin
from app.models.domain import (
    AuditStatus,
    Cafe,
    CafeRequest,
    CafeRequestStatus,
    CafeSettings,
    Category,
    MenuItem,
    Review,
    ReviewStatus,
    Table,
    User,
    UserRole,
)
from app.schemas.auth import validate_password_policy
from app.schemas.cafes import (
    CafeApproveRequest,
    CafeLoginResolveResponse,
    CafeProfileResponse,
    CafeProfileUpdate,
    CafePublicResponse,
    CafeRegisterRequest,
    CafeRegisterResponse,
    CafeRequestCreate,
    CafeRequestResponse,
    PublicMenuResponse,
)
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.services.email import (
    send_cafe_approval_email,
    send_cafe_request_acknowledgment,
    send_cafe_request_admin_notification,
)
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/cafe", tags=["cafe"])


async def get_cafe_settings(db: AsyncSession) -> CafeSettings | None:
    return (await db.execute(select(CafeSettings).order_by(CafeSettings.id).limit(1))).scalar_one_or_none()


def _profile_from_settings(settings: CafeSettings) -> CafeProfileResponse:
    return CafeProfileResponse(
        name=settings.cafe_name,
        name_ne=settings.cafe_name_ne,
        description=settings.description,
        address=settings.address,
        phone=settings.phone,
        email=settings.email,
        image_url=settings.image_url,
        image_public_id=settings.image_public_id,
        logo_url=settings.logo_url,
    )


@router.get("/profile", response_model=CafeProfileResponse)
async def get_cafe_profile(db: AsyncSession = Depends(get_db)) -> CafeProfileResponse:
    settings = await get_cafe_settings(db)
    if not settings:
        raise HTTPException(status_code=404, detail={"code": "NO_CAFE", "message": "No cafe profile is configured."})
    return _profile_from_settings(settings)


@router.put("/profile", response_model=CafeProfileResponse)
async def update_cafe_profile(
    request: Request,
    payload: CafeProfileUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),
) -> CafeProfileResponse:
    settings = await get_cafe_settings(db)
    if not settings:
        settings = CafeSettings(cafe_name=payload.name or "My Cafe")
        db.add(settings)
        await db.flush()
    old_value = _profile_from_settings(settings).model_dump(mode="json")
    field_map = {
        "name": "cafe_name",
        "name_ne": "cafe_name_ne",
        "description": "description",
        "address": "address",
        "phone": "phone",
        "email": "email",
        "image_url": "image_url",
        "image_public_id": "image_public_id",
        "logo_url": "logo_url",
    }
    values = payload.model_dump(exclude_unset=True)
    for key, value in values.items():
        setattr(settings, field_map[key], value)
    await write_audit_log(
        db,
        request=request,
        action="cafe.profile_updated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="cafe",
        resource_id=str(settings.id),
        old_value=old_value,
        new_value=payload.model_dump(exclude_unset=True, mode="json"),
    )
    await db.commit()
    await db.refresh(settings)
    return _profile_from_settings(settings)


@router.get("/public-menu", response_model=PublicMenuResponse)
async def get_public_menu(
    table_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> PublicMenuResponse:
    settings = await get_cafe_settings(db)
    table = None
    if table_id:
        table = (await db.execute(select(Table).where(Table.id == table_id))).scalar_one_or_none()
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
    categories = (
        await db.execute(
            select(Category)
            .where(Category.is_active.is_(True))
            .order_by(Category.sort_order, Category.name_en)
        )
    ).scalars().all()
    items = (
        await db.execute(
            select(MenuItem)
            .where(MenuItem.is_available.is_(True))
            .order_by(MenuItem.name_en)
        )
    ).scalars().all()
    rating_row = (
        await db.execute(
            select(func.avg(Review.rating), func.count(Review.id)).where(
                Review.status == ReviewStatus.published,
            )
        )
    ).one()
    average_rating = Decimal(str(rating_row[0])).quantize(Decimal("0.1")) if rating_row[0] is not None else None
    return PublicMenuResponse(
        cafe=CafePublicResponse(
            name=settings.cafe_name,
            name_ne=settings.cafe_name_ne,
            description=settings.description,
            address=settings.address,
            phone=settings.phone,
            image_url=settings.image_url,
            logo_url=settings.logo_url,
        ) if settings else None,
        table=PublicTableResponse.model_validate(table) if table else None,
        categories=[CategoryResponse.model_validate(category) for category in categories],
        items=[MenuItemResponse.model_validate(item) for item in items],
        average_rating=average_rating,
        review_count=int(rating_row[1] or 0),
    )


def _generate_slug(name: str) -> str:
    """Generate a URL-safe slug from a cafe name."""
    slug = name.strip().lower()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"\s+", "-", slug)
    slug = re.sub(r"-+", "-", slug)
    slug = slug.strip("-")[:50]
    return slug or "cafe"



async def create_cafe_owner_account(
    db: AsyncSession,
    *,
    cafe_name: str,
    owner_name: str,
    owner_email: str,
    owner_password: str,
    owner_phone: str | None,
) -> tuple[Cafe, User, str]:
    existing_user = await db.scalar(select(User).where(User.email == owner_email))
    if existing_user:
        raise HTTPException(
            status_code=409,
            detail={"code": "CONFLICT", "message": "A user with this email already exists."},
        )

    errors = validate_password_policy(owner_password, owner_name, owner_email)
    if errors:
        raise HTTPException(
            status_code=422,
            detail={"code": "VALIDATION_ERROR", "message": " ".join(errors)},
        )

    slug = _generate_slug(cafe_name)
    random_suffix = secrets.token_hex(4)
    admin_login_token = f"{slug}-{random_suffix}"
    base_slug = slug
    counter = 1
    while await db.scalar(select(Cafe).where(Cafe.slug == slug)):
        slug = f"{base_slug}-{counter}"
        admin_login_token = f"{slug}-{random_suffix}"
        counter += 1

    cafe = Cafe(
        name=cafe_name.strip(),
        slug=slug,
        admin_login_token=admin_login_token,
        is_active=True,
    )
    db.add(cafe)
    await db.flush()

    owner_password_hash = hash_password(owner_password)
    owner = User(
        name=owner_name.strip(),
        email=owner_email,
        password_hash=owner_password_hash,
        role=UserRole.cafe_owner,
        phone=owner_phone,
        cafe_id=cafe.id,
        is_active=True,
    )
    db.add(owner)
    await db.flush()
    await remember_password(db, owner, owner_password_hash)

    settings_row = CafeSettings(
        cafe_name=cafe_name.strip(),
        email=owner_email,
        phone=owner_phone,
    )
    db.add(settings_row)
    return cafe, owner, admin_login_token

@router.get("/by-login-token/{token}", response_model=CafeLoginResolveResponse)
@limiter.limit("30/minute")
async def resolve_cafe_by_login_token(
    request: Request,
    token: str,
    db: AsyncSession = Depends(get_db),
) -> CafeLoginResolveResponse:
    cafe = await db.scalar(
        select(Cafe).where(
            Cafe.admin_login_token == token,
            Cafe.is_active.is_(True),
        )
    )
    if not cafe:
        raise HTTPException(
            status_code=404,
            detail={"code": "CAFE_NOT_FOUND", "message": "Invalid cafe login link."},
        )
    return CafeLoginResolveResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=cafe.slug,
        is_active=cafe.is_active,
    )


@router.post("/request", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
async def submit_cafe_request(
    request: Request,
    payload: CafeRequestCreate,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    existing = await db.scalar(
        select(CafeRequest).where(
            CafeRequest.owner_email == str(payload.owner_email).lower(),
            CafeRequest.status == CafeRequestStatus.pending,
        )
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail={"code": "DUPLICATE_REQUEST", "message": "A pending request already exists for this email."},
        )

    cafe_request = CafeRequest(
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name.strip(),
        owner_email=str(payload.owner_email).lower(),
        owner_phone=payload.owner_phone,
        notes=payload.notes,
    )
    db.add(cafe_request)
    await db.flush()
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_submitted",
        status=AuditStatus.success,
        resource_type="cafe_request",
        resource_id=str(cafe_request.id),
    )
    await db.commit()
    await db.refresh(cafe_request)

    review_url = f"{settings.frontend_url.rstrip('/')}/super-admin/cafes"
    if settings.platform_admin_email:
        await send_cafe_request_admin_notification(
            to_email=settings.platform_admin_email,
            cafe_name=cafe_request.cafe_name,
            owner_name=cafe_request.owner_name,
            owner_email=cafe_request.owner_email,
            owner_phone=cafe_request.owner_phone,
            notes=cafe_request.notes,
            submitted_at=cafe_request.created_at.isoformat(),
            review_url=review_url,
        )
    await send_cafe_request_acknowledgment(
        to_email=cafe_request.owner_email,
        owner_name=cafe_request.owner_name,
        cafe_name=cafe_request.cafe_name,
    )

    return {"message": "Request submitted. You'll hear from us soon.", "request_id": str(cafe_request.id)}


@router.post("/register", response_model=CafeRegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
async def register_cafe(
    request: Request,
    payload: CafeRegisterRequest,
    db: AsyncSession = Depends(get_db),
    platform_admin: User = Depends(require_platform_admin),
) -> CafeRegisterResponse:
    cafe, owner, admin_login_token = await create_cafe_owner_account(
        db,
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name,
        owner_email=str(payload.owner_email).lower(),
        owner_password=payload.owner_password,
        owner_phone=payload.owner_phone,
    )
    await write_audit_log(
        db,
        request=request,
        action="cafe.registered",
        status=AuditStatus.success,
        actor=platform_admin,
        resource_type="cafe",
        resource_id=str(cafe.id),
    )
    await db.commit()

    return CafeRegisterResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=cafe.slug,
        admin_login_token=admin_login_token,
        login_url=f"/cafe/{admin_login_token}",
        owner_user_id=owner.id,
        message=f"Cafe registered successfully. Staff login URL is /cafe/{admin_login_token}",
    )


# ---------------------------------------------------------------------------
# Platform-admin: list, approve, reject cafe requests
# ---------------------------------------------------------------------------

@router.get("/platform/requests", response_model=list[CafeRequestResponse])
async def list_cafe_requests(
    request_status: CafeRequestStatus | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_platform_admin),
) -> list[CafeRequestResponse]:
    """Return all cafe requests, optionally filtered by status (pending/approved/rejected)."""
    q = select(CafeRequest).order_by(CafeRequest.created_at.desc())
    if request_status is not None:
        q = q.where(CafeRequest.status == request_status)
    rows = (await db.scalars(q)).all()
    return [CafeRequestResponse.model_validate(r) for r in rows]


@router.post("/platform/requests/{request_id}/approve", response_model=CafeRegisterResponse)
async def approve_cafe_request(
    request: Request,
    request_id: uuid.UUID,
    payload: CafeApproveRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
    settings: Settings = Depends(get_settings),
) -> CafeRegisterResponse:
    """
    Platform-admin approves a pending request.
    Creates Cafe + owner User + CafeSettings and emails the owner their login URL.
    """
    cafe_req = await db.get(CafeRequest, request_id)
    if not cafe_req or cafe_req.status != CafeRequestStatus.pending:
        raise HTTPException(
            status_code=404,
            detail={"code": "NOT_FOUND", "message": "Request not found or already processed."},
        )

    cafe, owner, admin_login_token = await create_cafe_owner_account(
        db,
        cafe_name=cafe_req.cafe_name,
        owner_name=cafe_req.owner_name,
        owner_email=cafe_req.owner_email,
        owner_password=payload.temp_password,
        owner_phone=cafe_req.owner_phone,
    )

    cafe_req.status = CafeRequestStatus.approved
    cafe_req.reviewed_by = current_user.id
    cafe_req.reviewed_at = datetime.now(timezone.utc)

    await write_audit_log(
        db,
        request=request,
        action="cafe.approved",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe",
        resource_id=str(cafe.id),
    )
    await db.commit()

    login_url = f"{settings.frontend_url.rstrip('/')}/cafe/{admin_login_token}"
    await send_cafe_approval_email(
        to_email=cafe_req.owner_email,
        owner_name=cafe_req.owner_name,
        cafe_name=cafe_req.cafe_name,
        login_url=login_url,
        admin_login_token=admin_login_token,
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


@router.patch("/platform/requests/{request_id}/reject", status_code=status.HTTP_200_OK)
async def reject_cafe_request(
    request: Request,
    request_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_platform_admin),
) -> dict[str, str]:
    """Platform-admin rejects a pending cafe request."""
    cafe_req = await db.get(CafeRequest, request_id)
    if not cafe_req or cafe_req.status != CafeRequestStatus.pending:
        raise HTTPException(
            status_code=404,
            detail={"code": "NOT_FOUND", "message": "Request not found or already processed."},
        )
    cafe_req.status = CafeRequestStatus.rejected
    cafe_req.reviewed_by = current_user.id
    cafe_req.reviewed_at = datetime.now(timezone.utc)
    await write_audit_log(
        db,
        request=request,
        action="cafe.request_rejected",
        status=AuditStatus.success,
        actor=current_user,
        resource_type="cafe_request",
        resource_id=str(cafe_req.id),
    )
    await db.commit()
    return {"message": "Request rejected."}