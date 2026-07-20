from fastapi import APIRouter, Depends, Request
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_cafe_manager, require_customer, require_plan_feature, require_platform_admin
from app.models.domain import AuditStatus, Cafe, Discount, LoyaltyLedger, LoyaltyRule, User
from app.schemas.loyalty import (
    CouponRedeemRequest,
    CouponRedeemResponse,
    CustomerCouponResponse,
    LoyaltyLedgerResponse,
    LoyaltyRuleResponse,
    LoyaltyRuleUpdate,
    LoyaltySummaryResponse,
    RedeemPreviewRequest,
    RedeemPreviewResponse,
)
from app.services.loyalty import ensure_loyalty_rule, get_active_loyalty_rule, loyalty_balance, redeem_points_for_coupon, redemption_preview
from app.api.v1.discounts import _brand_cafe_ids
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/loyalty", tags=["loyalty"])


@router.get("/rules", response_model=LoyaltyRuleResponse)
async def get_loyalty_rule(db: AsyncSession = Depends(get_db), _: User = Depends(require_plan_feature("loyalty", require_cafe_manager))) -> LoyaltyRule:
    rule = await ensure_loyalty_rule(db)
    await db.commit()
    await db.refresh(rule)
    return rule


@router.patch("/rules", response_model=LoyaltyRuleResponse)
async def update_loyalty_rule(
    request: Request,
    payload: LoyaltyRuleUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_cafe_manager),  # editable by cafe owners/managers from the owner panel
) -> LoyaltyRule:
    rule = await ensure_loyalty_rule(db, created_by=admin.id)
    old_value = LoyaltyRuleResponse.model_validate(rule).model_dump(mode="json")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(rule, key, value)
    await write_audit_log(
        db,
        request=request,
        action="loyalty.rule_updated",
        status=AuditStatus.success,
        actor=admin,
        resource_type="loyalty_rule",
        resource_id=str(rule.id),
        old_value=old_value,
        new_value=payload.model_dump(exclude_unset=True, mode="json"),
    )
    await db.commit()
    await db.refresh(rule)
    return rule


@router.get("/me", response_model=LoyaltySummaryResponse)
async def loyalty_me(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> LoyaltySummaryResponse:
    balance = await loyalty_balance(db, user.id)
    rule = await get_active_loyalty_rule(db)
    ledger = (
        await db.execute(
            select(LoyaltyLedger)
            .where(LoyaltyLedger.user_id == user.id)
            .order_by(LoyaltyLedger.created_at.desc())
            .limit(25)
        )
    ).scalars().all()
    return LoyaltySummaryResponse(
        user_id=user.id,
        balance=balance,
        active_rule=LoyaltyRuleResponse.model_validate(rule) if rule else None,
        ledger=[LoyaltyLedgerResponse.model_validate(row) for row in ledger],
    )


@router.post("/redeem-coupon", response_model=CouponRedeemResponse)
async def redeem_points_for_coupon_route(
    payload: CouponRedeemRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_customer),
) -> dict:
    from fastapi import HTTPException

    cafe_id = payload.cafe_id or user.cafe_id
    if cafe_id is None:
        raise HTTPException(status_code=422, detail={"code": "CAFE_REQUIRED", "message": "Please choose which cafe to use your points at."})
    if not await db.get(Cafe, cafe_id):
        raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "That cafe could not be found."})
    result = await redeem_points_for_coupon(db, user_id=user.id, points=payload.points, cafe_id=cafe_id)
    if not result["success"]:
        raise HTTPException(status_code=400, detail={"code": "REDEMPTION_FAILED", "message": result["message"]})
    await db.commit()
    return CouponRedeemResponse(
        code=result["code"],
        discount_amount=result["discount_amount"],
        points_used=result["points_used"],
        message=result["message"],
    )


@router.get("/my-coupons", response_model=list[CustomerCouponResponse])
async def my_coupons(
    cafe_id: uuid.UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[Discount]:
    resolved_cafe_id = cafe_id or user.cafe_id
    if resolved_cafe_id is None:
        return []
    cafe_ids = await _brand_cafe_ids(db, resolved_cafe_id)
    if not cafe_ids:
        return []
    rows = (
        await db.execute(
            select(Discount)
            .where(Discount.customer_user_id == user.id, Discount.cafe_id.in_(cafe_ids))
            .order_by(Discount.valid_from.desc())
        )
    ).scalars().all()
    return rows


@router.post("/redeem-preview", response_model=RedeemPreviewResponse)
async def redeem_preview(
    payload: RedeemPreviewRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RedeemPreviewResponse:
    preview = await redemption_preview(
        db,
        user_id=user.id,
        order_total=payload.order_total,
        points_requested=payload.points_requested,
    )
    return RedeemPreviewResponse(**preview)
