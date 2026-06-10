from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_platform_admin
from app.models.domain import AuditStatus, LoyaltyLedger, LoyaltyRule, User
from app.schemas.loyalty import (
    LoyaltyLedgerResponse,
    LoyaltyRuleResponse,
    LoyaltyRuleUpdate,
    LoyaltySummaryResponse,
    RedeemPreviewRequest,
    RedeemPreviewResponse,
)
from app.services.loyalty import ensure_loyalty_rule, get_active_loyalty_rule, loyalty_balance, redemption_preview
from app.utils.audit import write_audit_log

router = APIRouter(prefix="/loyalty", tags=["loyalty"])


@router.get("/rules", response_model=LoyaltyRuleResponse)
async def get_loyalty_rule(db: AsyncSession = Depends(get_db), _: User = Depends(require_platform_admin)) -> LoyaltyRule:
    rule = await ensure_loyalty_rule(db)
    await db.commit()
    await db.refresh(rule)
    return rule


@router.patch("/rules", response_model=LoyaltyRuleResponse)
async def update_loyalty_rule(
    request: Request,
    payload: LoyaltyRuleUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_platform_admin),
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
