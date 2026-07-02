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
from app.core.security import (
    get_optional_current_user,
    hash_password,
    remember_password,
    require_cafe_manager,
    require_platform_admin,
)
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
    CafeLoginResolveResponse,
    CafeProfileResponse,
    CafeProfileUpdate,
    CafePublicResponse,
    CafeRegisterRequest,
    CafeRegisterResponse,
    CafeRequestCreate,
    PublicMenuResponse,
)
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.services.email import (
    send_cafe_request_acknowledgment,
    send_cafe_request_admin_notification,
)
from app.utils.audit import write_audit_log
from app.utils.background import fire_and_forget
from app.utils.plans import days_remaining, sync_plan_status, trial_expires_at

router = APIRouter(prefix="/cafe", tags=["cafe"])


async def get_cafe_settings(db: AsyncSession, cafe_id: uuid.UUID | None = None) -> CafeSettings | None:
    query = select(CafeSettings)
    if cafe_id is not None:
        query = query.where(CafeSettings.cafe_id == cafe_id)
    else:
        query = query.order_by(CafeSettings.id).limit(1)
    return (await db.execute(query)).scalar_one_or_none()


def _profile_from_settings(settings: CafeSettings, cafe: Cafe | None = None) -> CafeProfileResponse:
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
        plan_tier=cafe.plan_tier if cafe else "trial",
        plan_expires_at=cafe.plan_expires_at if cafe else None,
        days_remaining=days_remaining(cafe.plan_expires_at) if cafe else None,
    )


@router.get("/profile", response_model=CafeProfileResponse)
async def get_cafe_profile(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
) -> CafeProfileResponse:
    cafe = await db.get(Cafe, user.cafe_id) if user and user.cafe_id else None
    if cafe:
        sync_plan_status(cafe)
        await db.commit()
    settings = await get_cafe_settings(db, user.cafe_id if user and user.cafe_id else None)
    if not settings:
        raise HTTPException(status_code=404, detail={"code": "NO_CAFE", "message": "No cafe profile is configured."})
    return _profile_from_settings(settings, cafe)


@router.put("/profile", response_model=CafeProfileResponse)
async def update_cafe_profile(
    request: Request,
    payload: CafeProfileUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),
) -> CafeProfileResponse:
    settings = await get_cafe_settings(db, admin.cafe_id)
    if not settings:
        settings = CafeSettings(cafe_id=admin.cafe_id, cafe_name=payload.name or "My Cafe")
        db.add(settings)
        await db.flush()
    cafe = await db.get(Cafe, admin.cafe_id) if admin.cafe_id else None
    old_value = _profile_from_settings(settings, cafe).model_dump(mode="json")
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
    if cafe:
        await db.refresh(cafe)
    return _profile_from_settings(settings, cafe)


@router.get("/public-menu", response_model=PublicMenuResponse)
async def get_public_menu(
    table_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> PublicMenuResponse:
    table = None
    cafe_id = None
    if table_id:
        table = (await db.execute(select(Table).where(Table.id == table_id))).scalar_one_or_none()
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
        cafe_id = table.cafe_id

    settings = await get_cafe_settings(db, cafe_id)
    if cafe_id is None and settings is not None:
        cafe_id = settings.cafe_id

    categories_query = (
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.sort_order, Category.name_en)
    )
    items_query = (
        select(MenuItem)
        .where(MenuItem.is_available.is_(True))
        .order_by(MenuItem.name_en)
    )
    if cafe_id is not None:
        categories_query = categories_query.where(Category.cafe_id == cafe_id)
        items_query = items_query.where(MenuItem.cafe_id == cafe_id)
    else:
        categories_query = categories_query.where(Category.cafe_id.is_(None))
        items_query = items_query.where(MenuItem.cafe_id.is_(None))

    categories = (await db.execute(categories_query)).scalars().all()
    items = (await db.execute(items_query)).scalars().all()

    review_filters = [Review.status == ReviewStatus.published]
    if cafe_id is not None:
        review_filters.append(Review.cafe_id == cafe_id)
    else:
        review_filters.append(Review.cafe_id.is_(None))
    rating_row = (
        await db.execute(
            select(func.avg(Review.rating), func.count(Review.id)).where(
                *review_filters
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
        plan_tier="trial",
        plan_expires_at=trial_expires_at(),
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
        cafe_id=cafe.id,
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
@limiter.limit("20/hour")
async def submit_cafe_request(
    request: Request,
    payload: CafeRequestCreate,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    cafe_request = CafeRequest(
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name.strip(),
        owner_email=str(payload.owner_email).lower(),
        owner_phone=payload.owner_phone,
        whatsapp_number=payload.whatsapp_number,
        location=payload.location,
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
        fire_and_forget(
            send_cafe_request_admin_notification(
                to_email=settings.platform_admin_email,
                cafe_name=cafe_request.cafe_name,
                owner_name=cafe_request.owner_name,
                owner_email=cafe_request.owner_email,
                owner_phone=cafe_request.owner_phone,
                whatsapp_number=cafe_request.whatsapp_number,
                location=cafe_request.location,
                notes=cafe_request.notes,
                submitted_at=cafe_request.created_at.isoformat(),
                review_url=review_url,
            )
        )
    fire_and_forget(
        send_cafe_request_acknowledgment(
            to_email=cafe_request.owner_email,
            owner_name=cafe_request.owner_name,
            cafe_name=cafe_request.cafe_name,
        )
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
    normalized_email = str(payload.owner_email).lower()
    existing_user = await db.scalar(
        select(User).where(User.email == normalized_email)
    )
    if existing_user:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "EMAIL_ALREADY_REGISTERED",
                "message": "A user with this email address already exists.",
            },
        )

    cafe, owner, admin_login_token = await create_cafe_owner_account(
        db,
        cafe_name=payload.cafe_name,
        owner_name=payload.owner_name,
        owner_email=normalized_email,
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
