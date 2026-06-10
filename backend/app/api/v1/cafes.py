import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import ensure_cafe_exists, slugify
from app.core.database import get_db
from app.core.security import require_platform_admin
from app.models.domain import AuditStatus, Cafe, Category, MenuItem, Review, ReviewStatus, Table, User
from app.schemas.cafes import CafeCreate, CafePublicMenuResponse, CafePublicResponse, CafeResponse, CafeUpdate
from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/cafes", tags=["cafes"])


async def unique_slug(db: AsyncSession, raw_slug: str, existing_id: uuid.UUID | None = None) -> str:
    base = slugify(raw_slug)
    candidate = base
    counter = 2
    while True:
        query = select(Cafe).where(Cafe.slug == candidate)
        if existing_id:
            query = query.where(Cafe.id != existing_id)
        if not (await db.execute(query)).scalar_one_or_none():
            return candidate
        candidate = f"{base}-{counter}"
        counter += 1


@router.get("", response_model=list[CafePublicResponse])
async def list_cafes(
    include_inactive: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
) -> list[Cafe]:
    query = select(Cafe).order_by(Cafe.name)
    if not include_inactive:
        query = query.where(Cafe.is_active.is_(True))
    return (await db.execute(query)).scalars().all()


@router.post("", response_model=CafeResponse)
async def create_cafe(
    request: Request,
    payload: CafeCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> Cafe:
    slug = await unique_slug(db, payload.slug or payload.name)
    cafe = Cafe(**payload.model_dump(exclude={"slug"}), slug=slug)
    db.add(cafe)
    await db.flush()
    if cafe.owner_id:
        owner = await db.get(User, cafe.owner_id)
        if owner:
            owner.cafe_id = cafe.id
    await write_audit_log(
        db,
        request=request,
        action="cafe.created",
        status=AuditStatus.success,
        actor=admin,
        resource_type="cafe",
        resource_id=str(cafe.id),
        new_value=payload.model_dump(mode="json"),
    )
    await db.commit()
    await db.refresh(cafe)
    return cafe


@router.patch("/{cafe_id}", response_model=CafeResponse)
async def update_cafe(
    cafe_id: uuid.UUID,
    request: Request,
    payload: CafeUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_platform_admin),
) -> Cafe:
    cafe = await ensure_cafe_exists(db, cafe_id)
    old_value = CafeResponse.model_validate(cafe).model_dump(mode="json")
    values = payload.model_dump(exclude_unset=True)
    if "slug" in values and values["slug"]:
        values["slug"] = await unique_slug(db, values["slug"], existing_id=cafe.id)
    for key, value in values.items():
        setattr(cafe, key, value)
    if cafe.owner_id:
        owner = await db.get(User, cafe.owner_id)
        if owner:
            owner.cafe_id = cafe.id
    await write_audit_log(
        db,
        request=request,
        action="cafe.updated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="cafe",
        resource_id=str(cafe.id),
        old_value=old_value,
        new_value=payload.model_dump(exclude_unset=True, mode="json"),
    )
    await db.commit()
    await db.refresh(cafe)
    return cafe


@router.get("/{cafe_id}/public-menu", response_model=CafePublicMenuResponse)
async def get_public_menu(
    cafe_id: uuid.UUID,
    table_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
) -> CafePublicMenuResponse:
    cafe = await ensure_cafe_exists(db, cafe_id)
    table = None
    if table_id:
        table = (
            await db.execute(select(Table).where(Table.id == table_id, Table.cafe_id == cafe.id))
        ).scalar_one_or_none()
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
    categories = (
        await db.execute(
            select(Category)
            .where(Category.cafe_id == cafe.id, Category.is_active.is_(True))
            .order_by(Category.sort_order, Category.name_en)
        )
    ).scalars().all()
    items = (
        await db.execute(
            select(MenuItem)
            .where(MenuItem.cafe_id == cafe.id, MenuItem.is_available.is_(True))
            .order_by(MenuItem.name_en)
        )
    ).scalars().all()
    rating_row = (
        await db.execute(
            select(func.avg(Review.rating), func.count(Review.id)).where(
                Review.cafe_id == cafe.id,
                Review.status == ReviewStatus.published,
            )
        )
    ).one()
    average_rating = Decimal(str(rating_row[0])).quantize(Decimal("0.1")) if rating_row[0] is not None else None
    return CafePublicMenuResponse(
        cafe=CafePublicResponse.model_validate(cafe),
        table=PublicTableResponse.model_validate(table) if table else None,
        categories=[CategoryResponse.model_validate(category) for category in categories],
        items=[MenuItemResponse.model_validate(item) for item in items],
        average_rating=average_rating,
        review_count=int(rating_row[1] or 0),
    )
