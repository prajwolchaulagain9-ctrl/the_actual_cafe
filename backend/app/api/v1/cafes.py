import re
import secrets
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from app.core.rate_limit import limiter
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import hash_password, require_cafe_manager, remember_password
from app.models.domain import (
    AuditStatus,
    Cafe,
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
    PublicMenuResponse,
)
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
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


@router.get("/by-login-token/{token}", response_model=CafeLoginResolveResponse)
@limiter.limit("30/minute")
async def resolve_cafe_by_login_token(
    request: Request,
    token: str,
    db: AsyncSession = Depends(get_db),
) -> CafeLoginResolveResponse:
    """Look up a cafe by its admin_login_token. Used by the frontend cafe/[token] page."""
    cafe = (
        await db.execute(
            select(Cafe).where(
                Cafe.admin_login_token == token,
                Cafe.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()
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


@router.post("/register", response_model=CafeRegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
async def register_cafe(
    request: Request,
    payload: CafeRegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> CafeRegisterResponse:
    """Self-service cafe onboarding. Creates cafe + cafe owner user atomically."""
    # Check email uniqueness
    existing_user = (
        await db.execute(select(User).where(User.email == payload.owner_email))
    ).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=409,
            detail={"code": "CONFLICT", "message": "A user with this email already exists."},
        )

    # Validate password
    errors = validate_password_policy(
        payload.owner_password, payload.owner_name, payload.owner_email
    )
    if errors:
        raise HTTPException(
            status_code=422,
            detail={"code": "VALIDATION_ERROR", "message": " ".join(errors)},
        )

    # Generate slug and token
    slug = _generate_slug(payload.cafe_name)
    random_suffix = secrets.token_hex(4)  # 8 hex chars
    admin_login_token = f"{slug}-{random_suffix}"

    # Ensure slug uniqueness
    base_slug = slug
    counter = 1
    while (await db.execute(select(Cafe).where(Cafe.slug == slug))).scalar_one_or_none():
        slug = f"{base_slug}-{counter}"
        admin_login_token = f"{slug}-{random_suffix}"
        counter += 1

    # Create the cafe
    cafe = Cafe(
        name=payload.cafe_name.strip(),
        slug=slug,
        admin_login_token=admin_login_token,
        is_active=True,
    )
    db.add(cafe)
    await db.flush()

    # Create cafe owner user
    owner_password_hash = hash_password(payload.owner_password)
    owner = User(
        name=payload.owner_name.strip(),
        email=payload.owner_email,
        password_hash=owner_password_hash,
        role=UserRole.cafe_owner,
        phone=payload.owner_phone,
        cafe_id=cafe.id,
        is_active=True,
    )
    db.add(owner)
    await db.flush()
    await remember_password(db, owner, owner_password_hash)

    # Create a basic CafeSettings row for the new cafe
    settings_row = CafeSettings(
        cafe_name=payload.cafe_name.strip(),
        email=payload.owner_email,
        phone=payload.owner_phone,
    )
    db.add(settings_row)

    await write_audit_log(
        db,
        request=request,
        action="cafe.registered",
        status=AuditStatus.success,
        actor=owner,
        resource_type="cafe",
        resource_id=str(cafe.id),
    )
    await db.commit()

    return CafeRegisterResponse(
        cafe_id=cafe.id,
        cafe_name=cafe.name,
        slug=slug,
        admin_login_token=admin_login_token,
        login_url=f"/cafe/{admin_login_token}",
        owner_user_id=owner.id,
        message=f"Cafe registered successfully. Your staff login URL is /cafe/{admin_login_token}",
    )

