import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_current_user, require_cafe_manager, require_plan_feature
from app.models.domain import AuditStatus, Cafe, Discount, DiscountType, Order, Table, User, now_utc
from app.schemas.discounts import (
    DiscountCreate,
    DiscountResponse,
    DiscountUpdate,
    DiscountValidateRequest,
    DiscountValidateResponse,
)
from app.utils.audit import write_audit_log
from app.utils.validation import money

router = APIRouter(prefix="/discounts", tags=["discounts"])


async def _brand_cafe_ids(db: AsyncSession, cafe_id: uuid.UUID) -> list[uuid.UUID]:
    cafe = await db.get(Cafe, cafe_id)
    if not cafe:
        return []
    return list((await db.execute(select(Cafe.id).where(Cafe.brand_id == cafe.brand_id))).scalars().all())


def compute_discount_amount(discount: Discount, order_total: Decimal) -> Decimal:
    if discount.type == DiscountType.percentage:
        amount = order_total * Decimal(discount.value) / Decimal("100")
    else:
        amount = Decimal(discount.value)
    return money(min(amount, order_total))


async def resolve_valid_discount(db: AsyncSession, code: str, order_total: Decimal, cafe_ids: list[uuid.UUID] | None = None, customer_user_id: uuid.UUID | None = None) -> Discount:
    normalized = code.strip().upper()
    filters = [Discount.code == normalized]
    if cafe_ids is not None:
        filters.append(Discount.cafe_id.in_(cafe_ids))
    discount = (await db.execute(select(Discount).where(*filters))).scalar_one_or_none()
    if not discount:
        raise HTTPException(status_code=400, detail={"code": "INVALID_COUPON", "message": "Invalid coupon code."})
    if not discount.is_active:
        raise HTTPException(status_code=400, detail={"code": "COUPON_INACTIVE", "message": "This coupon is no longer active."})
    if discount.customer_user_id is not None and discount.customer_user_id != customer_user_id:
        raise HTTPException(status_code=400, detail={"code": "COUPON_NOT_FOR_YOU", "message": "This coupon is not valid for your account."})
    now = now_utc()
    if discount.valid_from and now < discount.valid_from:
        raise HTTPException(status_code=400, detail={"code": "COUPON_NOT_STARTED", "message": "This coupon is not valid yet."})
    if discount.valid_to and now > discount.valid_to:
        raise HTTPException(status_code=400, detail={"code": "COUPON_EXPIRED", "message": "This coupon has expired."})
    if order_total < Decimal(discount.min_order):
        raise HTTPException(
            status_code=400,
            detail={"code": "COUPON_MIN_ORDER", "message": f"Minimum order of Rs {Decimal(discount.min_order):.0f} required for this coupon."},
        )
    if discount.max_uses is not None and discount.uses_count >= discount.max_uses:
        raise HTTPException(status_code=400, detail={"code": "COUPON_USED_UP", "message": "This coupon has reached its usage limit."})
    return discount


@router.get("", response_model=list[DiscountResponse])
async def list_discounts(db: AsyncSession = Depends(get_db), admin: User = Depends(require_plan_feature("coupons", require_cafe_manager))) -> list[Discount]:
    cafe_ids = await _brand_cafe_ids(db, admin.cafe_id) if admin.cafe_id else []
    return (
        await db.execute(
            select(Discount)
            .where(Discount.cafe_id.in_(cafe_ids), Discount.customer_user_id.is_(None))
            .order_by(Discount.valid_to.desc())
        )
    ).scalars().all()


@router.post("", response_model=DiscountResponse)
async def create_discount(
    request: Request,
    payload: DiscountCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_plan_feature("coupons", require_cafe_manager)),
) -> Discount:
    code = payload.code.strip().upper()
    cafe_ids = await _brand_cafe_ids(db, admin.cafe_id) if admin.cafe_id else []
    if (await db.execute(select(Discount).where(Discount.code == code, Discount.cafe_id.in_(cafe_ids)))).scalar_one_or_none():
        raise HTTPException(status_code=409, detail={"code": "CONFLICT", "message": f'Coupon "{code}" already exists.'})
    discount = Discount(**payload.model_dump(), cafe_id=admin.cafe_id)
    db.add(discount)
    await write_audit_log(db, request=request, action="discount.created", status=AuditStatus.success, actor=admin, resource_type="discount", resource_id=code)
    await db.commit()
    await db.refresh(discount)
    return discount


@router.patch("/{discount_id}", response_model=DiscountResponse)
async def update_discount(
    discount_id: uuid.UUID,
    request: Request,
    payload: DiscountUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_plan_feature("coupons", require_cafe_manager)),
) -> Discount:
    discount = await db.get(Discount, discount_id)
    cafe_ids = await _brand_cafe_ids(db, admin.cafe_id) if admin.cafe_id else []
    if not discount or discount.cafe_id not in cafe_ids:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Coupon not found."})
    values = payload.model_dump(exclude_unset=True)
    new_type = values.get("type", discount.type)
    new_value = values.get("value", discount.value)
    if new_type == DiscountType.percentage and Decimal(new_value) > Decimal("100"):
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "Percentage discount cannot exceed 100%."})
    for key, value in values.items():
        setattr(discount, key, value)
    if discount.valid_to <= discount.valid_from:
        raise HTTPException(status_code=422, detail={"code": "VALIDATION_ERROR", "message": "valid_to must be after valid_from."})
    await write_audit_log(db, request=request, action="discount.updated", status=AuditStatus.success, actor=admin, resource_type="discount", resource_id=str(discount.id))
    await db.commit()
    await db.refresh(discount)
    return discount


@router.delete("/{discount_id}")
async def delete_discount(
    discount_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_plan_feature("coupons", require_cafe_manager)),
) -> dict[str, str]:
    discount = await db.get(Discount, discount_id)
    cafe_ids = await _brand_cafe_ids(db, admin.cafe_id) if admin.cafe_id else []
    if not discount or discount.cafe_id not in cafe_ids:
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Coupon not found."})
    used = (await db.execute(select(Order.id).where(Order.discount_code == discount.id).limit(1))).scalar_one_or_none()
    if used or discount.uses_count > 0:
        discount.is_active = False
        message = "Coupon deactivated (has usage history)."
    else:
        await db.delete(discount)
        message = "Coupon deleted."
    await write_audit_log(db, request=request, action="discount.deleted", status=AuditStatus.success, actor=admin, resource_type="discount", resource_id=str(discount_id))
    await db.commit()
    return {"message": message}


@router.post("/validate", response_model=DiscountValidateResponse)
async def validate_discount_route(
    payload: DiscountValidateRequest,
    db: AsyncSession = Depends(get_db),
    actor: User | None = Depends(get_optional_current_user),
) -> DiscountValidateResponse:
    cafe_id = actor.cafe_id if actor and actor.cafe_id else payload.cafe_id
    if cafe_id is None and payload.table_id is not None:
        table = await db.get(Table, payload.table_id)
        if not table:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Table not found."})
        cafe_id = table.cafe_id
    if cafe_id is None:
        raise HTTPException(status_code=400, detail={"code": "CAFE_REQUIRED", "message": "A cafe is required to validate a coupon."})
    cafe_ids = await _brand_cafe_ids(db, cafe_id) if cafe_id is not None else None
    discount = await resolve_valid_discount(
        db,
        payload.code,
        payload.order_total,
        cafe_ids=cafe_ids,
        customer_user_id=actor.id if actor else None,
    )
    discount_amount = compute_discount_amount(discount, payload.order_total)
    return DiscountValidateResponse(
        code=discount.code,
        type=discount.type,
        value=discount.value,
        discount_amount=discount_amount,
        final_amount=money(payload.order_total - discount_amount),
        message=f"Coupon applied! You save Rs {discount_amount:.2f}.",
    )
