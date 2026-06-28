import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.models.domain import LoyaltyLedgerType, RewardRedemptionStatus
from app.utils.validation import sanitize_plain_text


class LoyaltyRuleUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    earn_rate: Decimal | None = Field(default=None, ge=Decimal("0.0000"), le=Decimal("10.0000"))
    redeem_rate: Decimal | None = Field(default=None, ge=Decimal("0.0000"), le=Decimal("1000.0000"))
    minimum_points: int | None = Field(default=None, ge=0, le=1_000_000)
    max_discount_amount: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("999999.99"))
    max_discount_percent: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("100.00"))
    points_expire_days: int | None = Field(default=None, ge=1, le=3650)
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def sanitize_name(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 100)


class LoyaltyRuleResponse(BaseModel):
    id: uuid.UUID
    name: str
    earn_rate: Decimal
    redeem_rate: Decimal
    minimum_points: int
    max_discount_amount: Decimal
    max_discount_percent: Decimal
    points_expire_days: int | None
    is_active: bool
    created_by: uuid.UUID | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class LoyaltyLedgerResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    order_id: uuid.UUID | None
    type: LoyaltyLedgerType
    points: int
    amount_npr: Decimal
    description: str | None
    expires_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class LoyaltySummaryResponse(BaseModel):
    user_id: uuid.UUID
    balance: int
    active_rule: LoyaltyRuleResponse | None
    ledger: list[LoyaltyLedgerResponse] = []


class RedeemPreviewRequest(BaseModel):
    order_total: Decimal = Field(ge=Decimal("0.00"), le=Decimal("999999.99"))
    points_requested: int = Field(default=0, ge=0, le=1_000_000)


class RedeemPreviewResponse(BaseModel):
    balance: int
    requested_points: int
    applied_points: int
    discount_amount: Decimal
    minimum_points: int
    can_redeem: bool
    message: str


class CouponRedeemRequest(BaseModel):
    points: int = Field(ge=1, le=1_000_000)
    # Customers aren't tied to a single cafe, so they choose which cafe the coupon
    # is for (it's only redeemable there). Falls back to the user's cafe for staff.
    cafe_id: uuid.UUID | None = None


class CouponRedeemResponse(BaseModel):
    code: str
    discount_amount: Decimal
    points_used: int
    message: str


class CustomerCouponResponse(BaseModel):
    id: uuid.UUID
    code: str
    value: Decimal
    type: str
    valid_from: datetime
    valid_to: datetime
    is_active: bool
    uses_count: int

    model_config = {"from_attributes": True}


class RewardRedemptionResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    order_id: uuid.UUID
    rule_id: uuid.UUID | None
    points_used: int
    discount_amount: Decimal
    status: RewardRedemptionStatus
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
