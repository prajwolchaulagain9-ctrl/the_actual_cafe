import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.models.domain import ExpenseCategory
from app.utils.validation import sanitize_plain_text


class ExpenseCreate(BaseModel):
    category: ExpenseCategory
    amount: Decimal = Field(gt=Decimal("0.00"), le=Decimal("999999.99"), multiple_of=Decimal("0.01"))
    description: str | None = Field(default=None, max_length=500)
    vendor_name: str | None = Field(default=None, max_length=100)
    payment_method: str | None = Field(default=None, max_length=30)
    attachment_url: str | None = Field(default=None, max_length=500)
    expense_date: datetime | None = None

    @field_validator("description", "vendor_name", "payment_method")
    @classmethod
    def sanitize_text(cls, value: str | None) -> str | None:
        limit = 500 if value is None else 500
        return sanitize_plain_text(value, limit)


class ExpenseUpdate(BaseModel):
    category: ExpenseCategory | None = None
    amount: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("999999.99"), multiple_of=Decimal("0.01"))
    description: str | None = Field(default=None, max_length=500)
    vendor_name: str | None = Field(default=None, max_length=100)
    payment_method: str | None = Field(default=None, max_length=30)
    attachment_url: str | None = Field(default=None, max_length=500)
    expense_date: datetime | None = None

    @field_validator("description", "vendor_name", "payment_method")
    @classmethod
    def sanitize_text(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class ExpenseResponse(BaseModel):
    id: uuid.UUID
    cafe_id: uuid.UUID
    category: ExpenseCategory
    amount: Decimal
    description: str | None = None
    vendor_name: str | None = None
    payment_method: str | None = None
    attachment_url: str | None = None
    expense_date: datetime
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ExpenseSummaryResponse(BaseModel):
    income: Decimal
    expenses: Decimal
    net_profit: Decimal
    expense_count: int
    category_totals: dict[str, Decimal]
