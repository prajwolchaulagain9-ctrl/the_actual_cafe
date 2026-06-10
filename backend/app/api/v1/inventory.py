import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cafe_scope import resolve_cafe_for_user
from app.core.database import get_db
from app.core.security import ensure_user_can_access_cafe, require_staff
from app.models.domain import AuditStatus, Inventory, User
from app.schemas.admin import InventoryCreate, InventoryResponse, InventoryUpdate
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/inventory", tags=["inventory"])


@router.get("", response_model=list[InventoryResponse])
async def list_inventory(cafe_id: uuid.UUID | None = None, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> list[Inventory]:
    resolved_cafe_id = await resolve_cafe_for_user(db, staff, cafe_id)
    return (
        await db.execute(select(Inventory).where(Inventory.cafe_id == resolved_cafe_id).order_by(Inventory.name))
    ).scalars().all()


@router.post("", response_model=InventoryResponse)
async def create_inventory(payload: InventoryCreate, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Inventory:
    cafe_id = await resolve_cafe_for_user(db, staff, payload.cafe_id)
    item = Inventory(**payload.model_dump(exclude={"cafe_id"}), cafe_id=cafe_id)
    db.add(item)
    await write_audit_log(db, request=request, action="inventory.created", status=AuditStatus.success, actor=staff, resource_type="inventory", resource_id=str(item.id))
    await db.commit()
    await db.refresh(item)
    return item


@router.put("/{inventory_id}", response_model=InventoryResponse)
async def update_inventory(inventory_id: uuid.UUID, payload: InventoryUpdate, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Inventory:
    item = await db.get(Inventory, inventory_id)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(staff, item.cafe_id)
    old_value = InventoryResponse.model_validate(item).model_dump(mode="json")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    await write_audit_log(db, request=request, action="inventory.updated", status=AuditStatus.success, actor=staff, resource_type="inventory", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump(exclude_unset=True, mode="json"))
    await db.commit()
    await db.refresh(item)
    return item


@router.patch("/{inventory_id}/stock", response_model=InventoryResponse)
async def update_stock(inventory_id: uuid.UUID, payload: InventoryUpdate, request: Request, db: AsyncSession = Depends(get_db), staff: User = Depends(require_staff)) -> Inventory:
    item = await db.get(Inventory, inventory_id)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    ensure_user_can_access_cafe(staff, item.cafe_id)
    if payload.current_stock is None:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "current_stock is required."})
    old_value = {"current_stock": str(item.current_stock)}
    item.current_stock = payload.current_stock
    await write_audit_log(db, request=request, action="inventory.stock_updated", status=AuditStatus.success, actor=staff, resource_type="inventory", resource_id=str(item.id), old_value=old_value, new_value={"current_stock": str(payload.current_stock)})
    await db.commit()
    await db.refresh(item)
    return item
