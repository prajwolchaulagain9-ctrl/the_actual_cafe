import asyncio
import uuid


import cloudinary
import cloudinary.api
import cloudinary.uploader
from cloudinary.utils import api_sign_request
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import require_cafe_owner, require_staff, utc_now
from app.models.domain import AuditStatus, CafeSettings, Category, MenuItem, MenuTranslation, User
from app.schemas.menu import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    MenuItemCreate,
    MenuItemResponse,
    MenuItemSpecialToggle,
    MenuItemToggle,
    MenuItemUpdate,
)
from app.services.translation import translate_category, translate_menu_item
from app.utils.audit import write_audit_log

SPECIAL_FIELDS = (
    "special_note",
    "special_event_name",
    "special_discount_type",
    "special_discount_value",
    "special_starts_at",
    "special_ends_at",
)


def ensure_special_discount_fits_price(item: MenuItem) -> None:
    if item.is_todays_special and item.special_discount_type == "flat" and item.special_discount_value is not None:
        if item.special_discount_value > item.price:
            raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Flat special discount cannot exceed item price."})


def clear_special_fields(item: MenuItem) -> None:
    for field in SPECIAL_FIELDS:
        setattr(item, field, None)

router = APIRouter(prefix="/menu", tags=["menu"])


def configure_cloudinary(settings: Settings) -> None:
    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )


@router.get("/categories", response_model=list[CategoryResponse])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_staff),
) -> list[Category]:
    return (
        await db.execute(
            select(Category)
            .where(Category.cafe_id == user.cafe_id)
            .order_by(Category.sort_order, Category.name_en)
        )
    ).scalars().all()


@router.post("/categories", response_model=CategoryResponse)
async def create_category(
    request: Request,
    payload: CategoryCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Category:
    category = Category(**payload.model_dump(), cafe_id=admin.cafe_id)
    db.add(category)
    await write_audit_log(db, request=request, action="category.created", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category.id), new_value=payload.model_dump())
    await db.commit()
    await db.refresh(category)
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == admin.cafe_id))).scalar_one_or_none()
    if settings:
        background_tasks.add_task(translate_category, db, category.id, category.name_en, settings.enabled_locales, cafe_id=cafe_id)
    return category


@router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    request: Request,
    payload: CategoryUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Category:
    category = await db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if category.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    old_value = CategoryResponse.model_validate(category).model_dump(mode="json")
    name_changed = payload.name_en is not None and payload.name_en != category.name_en
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(category, key, value)
    await write_audit_log(db, request=request, action="category.updated", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True))
    await db.commit()
    await db.refresh(category)
    if name_changed:
        settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == admin.cafe_id))).scalar_one_or_none()
        if settings:
            background_tasks.add_task(translate_category, db, category.id, category.name_en, settings.enabled_locales, cafe_id=cafe_id)
    return category


@router.delete("/categories/{category_id}")
async def delete_category(
    category_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> dict[str, str]:
    category = await db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if category.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    await db.delete(category)
    await write_audit_log(db, request=request, action="category.deleted", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category_id))
    await db.commit()
    return {"message": "Category deleted."}


@router.get("/items", response_model=list[MenuItemResponse])
async def list_menu_items(
    request: Request,
    available_only: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    user: User = Depends(require_staff),
) -> list[MenuItem]:
    query = select(MenuItem).where(MenuItem.cafe_id == user.cafe_id).order_by(MenuItem.name_en)
    if available_only:
        query = query.where(MenuItem.is_available.is_(True))
    return (await db.execute(query)).scalars().all()


@router.post("/items", response_model=MenuItemResponse)
@limiter.limit("20/minute")
async def create_menu_item(
    request: Request,
    payload: MenuItemCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    category = await db.get(Category, payload.category_id)
    if not category or category.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Category not found."})
    item = MenuItem(**payload.model_dump(), created_by=admin.id, cafe_id=admin.cafe_id)
    if not item.is_todays_special:
        clear_special_fields(item)
    ensure_special_discount_fits_price(item)
    db.add(item)
    await write_audit_log(db, request=request, action="menu_item.created", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), new_value=payload.model_dump(mode="json"))
    await db.commit()
    await db.refresh(item)
    settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == admin.cafe_id))).scalar_one_or_none()
    if settings:
        background_tasks.add_task(translate_menu_item, db, item.id, item.name_en, item.description_en, settings.enabled_locales, cafe_id=cafe_id)
    return item


@router.put("/items/{item_id}", response_model=MenuItemResponse)
async def update_menu_item(
    item_id: uuid.UUID,
    request: Request,
    payload: MenuItemUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if payload.category_id:
        category = await db.get(Category, payload.category_id)
        if not category or category.cafe_id != admin.cafe_id:
            raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Category not found."})
    old_value = MenuItemResponse.model_validate(item).model_dump(mode="json")
    name_changed = payload.name_en is not None and payload.name_en != item.name_en
    desc_changed = payload.description_en is not None and payload.description_en != item.description_en
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    if item.is_todays_special is False:
        clear_special_fields(item)
    ensure_special_discount_fits_price(item)
    await write_audit_log(db, request=request, action="menu_item.updated", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True, mode="json"))
    await db.commit()
    await db.refresh(item)
    if name_changed or desc_changed:
        settings = (await db.execute(select(CafeSettings).where(CafeSettings.cafe_id == admin.cafe_id))).scalar_one_or_none()
        if settings:
            background_tasks.add_task(translate_menu_item, db, item.id, item.name_en, item.description_en, settings.enabled_locales, cafe_id=cafe_id)
    return item


@router.delete("/items/{item_id}")
async def delete_menu_item(
    item_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    public_id = item.image_public_id
    await db.delete(item)
    await write_audit_log(db, request=request, action="menu_item.deleted", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item_id))
    await db.commit()
    if public_id:
        configure_cloudinary(settings)
        await asyncio.to_thread(cloudinary.uploader.destroy, public_id, invalidate=True)
    return {"message": "Menu item deleted."}


@router.patch("/items/{item_id}/toggle", response_model=MenuItemResponse)
async def toggle_menu_item(
    item_id: uuid.UUID,
    request: Request,
    payload: MenuItemToggle,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    old_value = {"is_available": item.is_available}
    item.is_available = payload.is_available
    await write_audit_log(db, request=request, action="menu_item.availability_toggled", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump())
    await db.commit()
    await db.refresh(item)
    return item


@router.patch("/items/{item_id}/special", response_model=MenuItemResponse)
async def toggle_todays_special(
    item_id: uuid.UUID,
    request: Request,
    payload: MenuItemSpecialToggle,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    item.is_todays_special = payload.is_todays_special
    if payload.is_todays_special:
        for field in SPECIAL_FIELDS:
            setattr(item, field, getattr(payload, field))
    else:
        clear_special_fields(item)
    ensure_special_discount_fits_price(item)
    await write_audit_log(db, request=request, action="menu_item.special_toggled", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), new_value=payload.model_dump())
    await db.commit()
    await db.refresh(item)
    return item


@router.get("/upload-signature")
async def upload_signature(
    _: Request,
    admin: User = Depends(require_cafe_owner),
    settings: Settings = Depends(get_settings),
) -> dict[str, str | int]:
    configure_cloudinary(settings)
    timestamp = int(utc_now().timestamp())
    params = {"timestamp": timestamp, "folder": "swadlink/menu"}
    signature = api_sign_request(params, settings.cloudinary_api_secret)
    return {
        "cloud_name": settings.cloudinary_cloud_name,
        "api_key": settings.cloudinary_api_key,
        "timestamp": timestamp,
        "folder": "swadlink/menu",
        "signature": signature,
    }


@router.get("/translations/{item_id}")
async def get_item_translations(
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> dict:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    result = await db.execute(
        select(MenuTranslation).where(
            MenuTranslation.entity_type == "menu_item",
            MenuTranslation.entity_id == item_id,
        )
    )
    translations: dict[str, dict[str, dict]] = {}
    for row in result.scalars().all():
        translations.setdefault(row.locale, {})[row.field] = {
            "value": row.value,
            "source": row.source,
        }
    return {"item_id": str(item_id), "translations": translations}


@router.put("/translations/{item_id}/{locale}")
async def update_item_translation(
    item_id: uuid.UUID,
    locale: str,
    request: Request,
    payload: dict,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> dict:
    item = await db.get(MenuItem, item_id)
    if not item or item.cafe_id != admin.cafe_id:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    if locale in ("en", "ne"):
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Cannot override English or Nepali via translations API."})

    from datetime import datetime, timezone
    from sqlalchemy.dialects.postgresql import insert as pg_insert

    now = datetime.now(timezone.utc)
    updated_fields = []
    for field_name in ("name", "description"):
        value = payload.get(field_name)
        if value is None:
            continue
        stmt = pg_insert(MenuTranslation).values(
            id=uuid.uuid4(),
            entity_type="menu_item",
            entity_id=item_id,
            locale=locale,
            field=field_name,
            value=value,
            source="manual",
            source_hash=None,
            created_at=now,
            updated_at=now,
        ).on_conflict_do_update(
            constraint="uq_menu_translations_entity_locale_field",
            set_={"value": value, "source": "manual", "source_hash": None, "updated_at": now},
        )
        await db.execute(stmt)
        updated_fields.append(field_name)

    await write_audit_log(db, request=request, action="translation.manual_override", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item_id))
    await db.commit()
    return {"item_id": str(item_id), "locale": locale, "updated_fields": updated_fields}
