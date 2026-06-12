import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import ensure_user_can_access_cafe, require_kitchen_staff, user_is_platform_admin
from app.models.domain import AuditStatus, Kot, Order, OrderItem, User
from app.schemas.orders import KotItemStatusUpdate, KotResponse
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/kot", tags=["kot"])


@router.get("/active", response_model=list[KotResponse])
async def active_kot(db: AsyncSession = Depends(get_db), staff: User = Depends(require_kitchen_staff)) -> list[Kot]:
    query = select(Kot).join(Order, Kot.order_id == Order.id).where(Kot.completed_at.is_(None))
    if not user_is_platform_admin(staff):
        query = query.where(Order.cafe_id == staff.cafe_id)
    return (await db.execute(query)).scalars().all()


@router.patch("/items/{item_id}/status")
async def update_kot_item_status(
    item_id: uuid.UUID,
    payload: KotItemStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    staff: User = Depends(require_kitchen_staff),
) -> dict[str, str]:
    item = await db.get(OrderItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Item not found."})
    order = await db.get(Order, item.order_id)
    if order:
        ensure_user_can_access_cafe(staff, order.cafe_id)
    old_value = {"status": item.status.value}
    item.status = payload.status
    await write_audit_log(db, request=request, action="kot.item_status_updated", status=AuditStatus.success, actor=staff, resource_type="order_item", resource_id=str(item.id), old_value=old_value, new_value=payload.model_dump(mode="json"))
    await db.commit()
    return {"message": "Item status updated."}
