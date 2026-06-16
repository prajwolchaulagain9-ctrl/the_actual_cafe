import asyncio
import uuid
from datetime import UTC, datetime

import cloudinary
import cloudinary.api
import cloudinary.uploader
from cloudinary.utils import api_sign_request
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import get_default_cafe_id, resolve_cafe_for_user
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import ensure_user_can_access_cafe, get_optional_current_user, require_cafe_owner
from app.models.domain import AuditStatus, Category, MenuItem, User, UserRole
from app.schemas.menu import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    MenuItemCreate,
    MenuItemResponse,
    MenuItemToggle,
    MenuItemUpdate,
)
from app.utils.audit import write_audit_log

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
    cafe_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_current_user),
) -> list[Category]:
    if user and user.role in {UserRole.cafe_owner, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff}:
        resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    else:
        resolved_cafe_id = cafe_id or await get_default_cafe_id(db)
    return (
        await db.execute(
            select(Category)
            .where(Category.cafe_id == resolved_cafe_id)
            .order_by(Category.sort_order, Category.name_en)
        )
    ).scalars().all()


@router.post("/categories", response_model=CategoryResponse)
async def create_category(
    request: Request,
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Category:
    cafe_id = await resolve_cafe_for_user(db, admin, payload.cafe_id)
    category = Category(**payload.model_dump(exclude={"cafe_id"}), cafe_id=cafe_id)
    db.add(category)
    await write_audit_log(db, request=request, action="category.created", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category.id), new_value=payload.model_dump())
    await db.commit()
    await db.refresh(category)
    return category


@router.put("/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: uuid.UUID,
    request: Request,
    payload: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> Category:
    category = await db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(admin, category.cafe_id)
    old_value = CategoryResponse.model_validate(category).model_dump(mode="json")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(category, key, value)
    await write_audit_log(db, request=request, action="category.updated", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True))
    await db.commit()
    await db.refresh(category)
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
    ensure_user_can_access_cafe(admin, category.cafe_id)
    await db.delete(category)
    await write_audit_log(db, request=request, action="category.deleted", status=AuditStatus.success, actor=admin, resource_type="category", resource_id=str(category_id))
    await db.commit()
    return {"message": "Category deleted."}


@router.get("/items", response_model=list[MenuItemResponse])
async def list_menu_items(
    request: Request,
    cafe_id: uuid.UUID | None = None,
    available_only: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
    user: User | None = Depends(get_optional_current_user),
) -> list[MenuItem]:
    if user and user.role in {UserRole.cafe_owner, UserRole.staff, UserRole.waiter, UserRole.kitchen_staff}:
        resolved_cafe_id = await resolve_cafe_for_user(db, user, cafe_id)
    else:
        resolved_cafe_id = cafe_id or await get_default_cafe_id(db)
    query = select(MenuItem).where(MenuItem.cafe_id == resolved_cafe_id).order_by(MenuItem.name_en)
    if available_only:
        query = query.where(MenuItem.is_available.is_(True))
    return (await db.execute(query)).scalars().all()


@router.post("/items", response_model=MenuItemResponse)
@limiter.limit("20/minute")
async def create_menu_item(
    request: Request,
    payload: MenuItemCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    cafe_id = await resolve_cafe_for_user(db, admin, payload.cafe_id)
    category = await db.get(Category, payload.category_id)
    if not category or category.cafe_id != cafe_id:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Category must belong to the selected cafe."})
    item = MenuItem(**payload.model_dump(exclude={"cafe_id"}), cafe_id=cafe_id, created_by=admin.id)
    db.add(item)
    await write_audit_log(db, request=request, action="menu_item.created", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), new_value=payload.model_dump(mode="json"))
    await db.commit()
    await db.refresh(item)
    return item


@router.put("/items/{item_id}", response_model=MenuItemResponse)
async def update_menu_item(
    item_id: uuid.UUID,
    request: Request,
    payload: MenuItemUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_owner),
) -> MenuItem:
    item = await db.get(MenuItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(admin, item.cafe_id)
    if payload.category_id:
        category = await db.get(Category, payload.category_id)
        if not category or category.cafe_id != item.cafe_id:
            raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Category must belong to the selected cafe."})
    old_value = MenuItemResponse.model_validate(item).model_dump(mode="json")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    await write_audit_log(db, request=request, action="menu_item.updated", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True, mode="json"))
    await db.commit()
    await db.refresh(item)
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
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(admin, item.cafe_id)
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
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(admin, item.cafe_id)
    old_value = {"is_available": item.is_available}
    item.is_available = payload.is_available
    await write_audit_log(db, request=request, action="menu_item.availability_toggled", status=AuditStatus.success, actor=admin, resource_type="menu_item", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump())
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
    timestamp = int(datetime.now(UTC).timestamp())
    params = {"timestamp": timestamp, "folder": "swadsync/menu", "resource_type": "image"}
    signature = api_sign_request(params, settings.cloudinary_api_secret)
    return {
        "cloud_name": settings.cloudinary_cloud_name,
        "api_key": settings.cloudinary_api_key,
        "timestamp": timestamp,
        "folder": "swadsync/menu",
        "signature": signature,
    }
