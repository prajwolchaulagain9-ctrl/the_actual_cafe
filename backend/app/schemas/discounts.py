import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator

from app.models.domain import DiscountType


class DiscountCreate(BaseModel):
    code: str = Field(min_length=3, max_length=20, pattern=r"^[A-Za-z0-9\-]+$")
    type: DiscountType = DiscountType.percentage
    value: Decimal = Field(gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    min_order: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), le=Decimal("999999.99"), multiple_of=Decimal("0.01"))
    max_uses: int | None = Field(default=None, ge=1, le=1_000_000)
    valid_from: datetime
    valid_to: datetime
    is_active: bool = True

    @model_validator(mode="after")
    def check(self) -> "DiscountCreate":
        if self.type == DiscountType.percentage and self.value > Decimal("100"):
            raise ValueError("Percentage discount cannot exceed 100%.")
        if self.valid_to <= self.valid_from:
            raise ValueError("valid_to must be after valid_from.")
        return self


class DiscountUpdate(BaseModel):
    type: DiscountType | None = None
    value: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    min_order: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("999999.99"), multiple_of=Decimal("0.01"))
    max_uses: int | None = Field(default=None, ge=1, le=1_000_000)
    valid_from: datetime | None = None
    valid_to: datetime | None = None
    is_active: bool | None = None


class DiscountResponse(BaseModel):
    id: uuid.UUID
    code: str
    type: DiscountType
    value: Decimal
    min_order: Decimal
    max_uses: int | None
    uses_count: int
    valid_from: datetime
    valid_to: datetime
    is_active: bool

    model_config = {"from_attributes": True}


class DiscountValidateRequest(BaseModel):
    code: str = Field(min_length=1, max_length=20)
    order_total: Decimal = Field(ge=Decimal("0.00"), le=Decimal("999999.99"))
    # Required for unauthenticated (QR guest) callers so coupons are scoped to one
    # cafe; ignored for authenticated users, whose own cafe_id takes precedence.
    cafe_id: uuid.UUID | None = None


class DiscountValidateResponse(BaseModel):
    code: str
    type: DiscountType
    value: Decimal
    discount_amount: Decimal
    final_amount: Decimal
    message: str
