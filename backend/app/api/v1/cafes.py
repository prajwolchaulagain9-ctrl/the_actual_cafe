import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_cafe_manager
from app.models.domain import AuditStatus, CafeSettings, Category, MenuItem, Review, ReviewStatus, Table, User
from app.schemas.cafes import CafeProfileResponse, CafeProfileUpdate, CafePublicResponse, PublicMenuResponse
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
