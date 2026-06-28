import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_FLOOR

from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.domain import (
    Discount,
    DiscountType,
    LoyaltyLedger,
    LoyaltyLedgerType,
    LoyaltyRule,
    Order,
    OrderStatus,
    User,
    PaymentStatus,
    RewardRedemption,
    RewardRedemptionStatus,
    now_utc,
)
from app.utils.validation import money


async def get_active_loyalty_rule(db: AsyncSession) -> LoyaltyRule | None:
    return (
        await db.execute(
            select(LoyaltyRule)
            .where(LoyaltyRule.is_active.is_(True))
            .order_by(LoyaltyRule.updated_at.desc(), LoyaltyRule.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()


async def ensure_loyalty_rule(db: AsyncSession, created_by: uuid.UUID | None = None) -> LoyaltyRule:
    rule = await get_active_loyalty_rule(db)
    if rule:
        return rule
    rule = LoyaltyRule(created_by=created_by)
    db.add(rule)
    await db.flush()
    return rule


async def loyalty_balance(db: AsyncSession, user_id: uuid.UUID) -> int:
    now = now_utc()
    total = await db.scalar(
        select(func.coalesce(func.sum(LoyaltyLedger.points), 0)).where(
            LoyaltyLedger.user_id == user_id,
            (LoyaltyLedger.expires_at.is_(None)) | (LoyaltyLedger.expires_at > now),
        )
    )
    return int(total or 0)


def points_for_order_total(rule: LoyaltyRule | None, order_total: Decimal) -> int:
    if not rule or not rule.is_active or rule.earn_rate <= 0:
        return 0
    return max(0, int((Decimal(order_total) * Decimal(rule.earn_rate)).to_integral_value(rounding=ROUND_FLOOR)))


async def redemption_preview(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    order_total: Decimal,
    points_requested: int,
) -> dict[str, object]:
    rule = await get_active_loyalty_rule(db)
    balance = await loyalty_balance(db, user_id)
    if not rule or not rule.is_active:
        return {
            "balance": balance,
            "requested_points": points_requested,
            "applied_points": 0,
            "discount_amount": Decimal("0.00"),
            "minimum_points": 0,
            "can_redeem": False,
            "message": "Loyalty redemptions are not active.",
        }
    if balance < rule.minimum_points:
        return {
            "balance": balance,
            "requested_points": points_requested,
            "applied_points": 0,
            "discount_amount": Decimal("0.00"),
            "minimum_points": rule.minimum_points,
            "can_redeem": False,
            "message": f"Collect at least {rule.minimum_points} points to redeem.",
        }
    if rule.redeem_rate <= 0 or order_total <= 0:
        return {
            "balance": balance,
            "requested_points": points_requested,
            "applied_points": 0,
            "discount_amount": Decimal("0.00"),
            "minimum_points": rule.minimum_points,
            "can_redeem": False,
            "message": "This order is not eligible for redemption.",
        }

    cap_by_percent = money(Decimal(order_total) * Decimal(rule.max_discount_percent) / Decimal("100"))
    discount_cap = min(money(Decimal(order_total)), money(Decimal(rule.max_discount_amount)), cap_by_percent)
    max_points_by_cap = int((discount_cap / Decimal(rule.redeem_rate)).to_integral_value(rounding=ROUND_FLOOR))
    max_points = max(0, min(balance, max_points_by_cap))
    desired_points = points_requested or max_points
    applied_points = min(desired_points, max_points)
    if applied_points < rule.minimum_points:
        applied_points = 0
    discount = money(Decimal(applied_points) * Decimal(rule.redeem_rate))
    return {
        "balance": balance,
        "requested_points": points_requested,
        "applied_points": applied_points,
        "discount_amount": discount,
        "minimum_points": rule.minimum_points,
        "can_redeem": applied_points > 0,
        "message": "Points can be applied." if applied_points > 0 else "Not enough eligible points for this order.",
    }


async def apply_redemption_to_order(db: AsyncSession, *, order: Order, user_id: uuid.UUID, points_requested: int) -> dict | None:
    """Apply a points redemption to the order. Returns a small result dict
    (applied_points, discount_amount, message) so callers can tell the customer
    what happened — or None when no redemption was requested."""
    if points_requested <= 0:
        return None
    # Serialize redemptions for this user so two concurrent orders cannot both
    # pass the balance check and spend more points than the customer has.
    bind = db.get_bind()
    if bind and bind.dialect.name == "postgresql":
        await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": f"loyalty:redeem:{user_id}"})
    preview = await redemption_preview(db, user_id=user_id, order_total=Decimal(order.grand_total), points_requested=points_requested)
    applied_points = int(preview["applied_points"])
    discount = Decimal(preview["discount_amount"])
    if applied_points <= 0 or discount <= 0:
        return {"applied_points": 0, "discount_amount": Decimal("0.00"), "message": str(preview["message"])}
    rule = await get_active_loyalty_rule(db)
    order.loyalty_points_redeemed = applied_points
    order.loyalty_discount_amount = discount
    order.discount_amount = money(Decimal(order.discount_amount) + discount)
    order.grand_total = money(Decimal(order.grand_total) - discount)
    db.add(
        LoyaltyLedger(
            user_id=user_id,
            order_id=order.id,
            type=LoyaltyLedgerType.redeem,
            points=-applied_points,
            amount_npr=discount,
            description="Redeemed at checkout",
        )
    )
    db.add(
        RewardRedemption(
            user_id=user_id,
            order_id=order.id,
            rule_id=rule.id if rule else None,
            points_used=applied_points,
            discount_amount=discount,
            status=RewardRedemptionStatus.applied,
        )
    )
    return {
        "applied_points": applied_points,
        "discount_amount": discount,
        "message": f"Redeemed {applied_points} points for Rs {discount:.0f} off.",
    }


async def award_order_points(db: AsyncSession, *, order: Order) -> int:
    if not order.customer_user_id:
        return 0
    if order.status == OrderStatus.cancelled or order.payment_status != PaymentStatus.paid:
        return 0
    existing = await db.scalar(
        select(func.count(LoyaltyLedger.id)).where(
            LoyaltyLedger.order_id == order.id,
            LoyaltyLedger.type == LoyaltyLedgerType.earn,
        )
    )
    if existing:
        return order.loyalty_points_earned
    rule = await get_active_loyalty_rule(db)
    points = points_for_order_total(rule, Decimal(order.grand_total))
    if points <= 0:
        return 0
    expires_at = now_utc() + timedelta(days=rule.points_expire_days) if rule and rule.points_expire_days else None
    order.loyalty_points_earned = points
    db.add(
        LoyaltyLedger(
            user_id=order.customer_user_id,
            order_id=order.id,
            type=LoyaltyLedgerType.earn,
            points=points,
            amount_npr=money(Decimal(order.grand_total)),
            description="Earned from paid order",
            expires_at=expires_at,
        )
    )
    return points


def _generate_coupon_code() -> str:
    import secrets
    return "LOYAL-" + secrets.token_hex(4).upper()


async def redeem_points_for_coupon(db: AsyncSession, *, user_id: uuid.UUID, points: int, cafe_id: uuid.UUID | None = None) -> dict:
    rule = await get_active_loyalty_rule(db)
    balance = await loyalty_balance(db, user_id)
    if not rule or not rule.is_active:
        return {"success": False, "message": "Loyalty redemptions are not active."}
    if balance < rule.minimum_points:
        return {"success": False, "message": f"Collect at least {rule.minimum_points} points to redeem."}
    if points < rule.minimum_points:
        return {"success": False, "message": f"Minimum {rule.minimum_points} points required to redeem."}
    if points > balance:
        return {"success": False, "message": "You don't have enough points."}
    if rule.redeem_rate <= 0:
        return {"success": False, "message": "Redemption rate is not configured."}
    discount_amount = money(Decimal(points) * Decimal(rule.redeem_rate))
    code = _generate_coupon_code()
    now = now_utc()
    if cafe_id is None:
        user = await db.get(User, user_id)
        cafe_id = user.cafe_id if user else None
    if cafe_id is None:
        return {"success": False, "message": "Could not determine cafe for coupon."}
    discount = Discount(
        code=code,
        cafe_id=cafe_id,
        type=DiscountType.flat,
        value=discount_amount,
        min_order=Decimal("0.00"),
        max_uses=1,
        uses_count=0,
        valid_from=now,
        valid_to=now + timedelta(days=30),
        is_active=True,
        customer_user_id=user_id,
    )
    db.add(discount)
    db.add(
        LoyaltyLedger(
            user_id=user_id,
            type=LoyaltyLedgerType.redeem,
            points=-points,
            amount_npr=discount_amount,
            description=f"Redeemed for coupon {code}",
        )
    )
    await db.flush()
    return {
        "success": True,
        "code": code,
        "discount_amount": discount_amount,
        "points_used": points,
        "message": f"Coupon {code} generated for Rs {discount_amount:.0f} discount.",
    }


async def reverse_order_redemption(db: AsyncSession, *, order: Order) -> None:
    if not order.customer_user_id or order.loyalty_points_redeemed <= 0:
        return
    existing = await db.scalar(
        select(func.count(LoyaltyLedger.id)).where(
            LoyaltyLedger.order_id == order.id,
            LoyaltyLedger.type == LoyaltyLedgerType.adjustment,
            LoyaltyLedger.description == "Reversed cancelled order redemption",
        )
    )
    if existing:
        return
    db.add(
        LoyaltyLedger(
            user_id=order.customer_user_id,
            order_id=order.id,
            type=LoyaltyLedgerType.adjustment,
            points=order.loyalty_points_redeemed,
            amount_npr=money(Decimal(order.loyalty_discount_amount)),
            description="Reversed cancelled order redemption",
        )
    )
