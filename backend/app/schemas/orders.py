import uuid
from datetime import datetime
from decimal import Decimal

from typing import Any

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.domain import OrderItemStatus, OrderStatus, OrderType, PaymentMethod, PaymentStatus
from app.utils.validation import NEPAL_PHONE_RE, sanitize_plain_text


class OrderItemCreate(BaseModel):
    menu_item_id: uuid.UUID
    quantity: int = Field(ge=1, le=99)
    special_instructions: str | None = Field(default=None, max_length=200)

    @field_validator("special_instructions")
    @classmethod
    def sanitize_instructions(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)


class OrderCreate(BaseModel):
    table_id: uuid.UUID | None = None
    qr_token: str | None = Field(default=None, pattern=r"^[A-Fa-f0-9]{32}$")
    customer_session_id: str | None = Field(default=None, max_length=128, pattern=r"^[A-Za-z0-9:-]+$")
    guest_session_id: str | None = Field(default=None, max_length=128, pattern=r"^[A-Za-z0-9:-]+$")
    order_type: OrderType = OrderType.dine_in
    notes: str | None = Field(default=None, max_length=500)
    kitchen_notes: str | None = Field(default=None, max_length=500)
    customer_phone: str | None = Field(default=None, pattern=NEPAL_PHONE_RE.pattern)
    redeem_points: int = Field(default=0, ge=0, le=1_000_000)
    discount_code: str | None = Field(default=None, max_length=20, pattern=r"^[A-Za-z0-9\-]+$")
    items: list[OrderItemCreate] = Field(min_length=1, max_length=50)

    @field_validator("notes", "kitchen_notes")
    @classmethod
    def sanitize_notes(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class OrderItemsAdd(BaseModel):
    items: list[OrderItemCreate] = Field(min_length=1, max_length=50)


class OrderUpdate(BaseModel):
    # NOTE: status is intentionally NOT updatable here — all status changes must
    # go through PATCH /orders/{id}/status so the state machine, role checks,
    # billing, and loyalty side effects are enforced.
    notes: str | None = Field(default=None, max_length=500)
    kitchen_notes: str | None = Field(default=None, max_length=500)

    @field_validator("notes", "kitchen_notes")
    @classmethod
    def sanitize_notes(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class OrderPayRequest(BaseModel):
    payment_method: PaymentMethod
    payment_status: PaymentStatus = PaymentStatus.paid
    discount_code: str | None = Field(default=None, pattern=r"^[A-Z0-9\-]{3,20}$")


class OrderResponseItem(BaseModel):
    id: uuid.UUID
    menu_item_id: uuid.UUID
    quantity: int
    unit_price: Decimal
    subtotal: Decimal
    special_instructions: str | None
    status: OrderItemStatus
    name_en: str | None = None
    name_ne: str | None = None

    @model_validator(mode="before")
    @classmethod
    def include_menu_item_names(cls, value: Any) -> Any:
        if isinstance(value, dict):
            return value
        menu_item = getattr(value, "menu_item", None)
        if menu_item is None:
            return value
        return {
            "id": value.id,
            "menu_item_id": value.menu_item_id,
            "quantity": value.quantity,
            "unit_price": value.unit_price,
            "subtotal": value.subtotal,
            "special_instructions": value.special_instructions,
            "status": value.status,
            "name_en": menu_item.name_en,
            "name_ne": menu_item.name_ne,
        }

    model_config = {"from_attributes": True}


class OrderResponse(BaseModel):
    id: uuid.UUID
    table_id: uuid.UUID | None
    table_name: str | None = None
    waiter_id: uuid.UUID | None
    customer_user_id: uuid.UUID | None = None
    customer_session_id: str | None = None
    guest_session_id: str | None = None
    customer_phone: str | None = None
    status: OrderStatus
    order_type: OrderType
    notes: str | None = None
    kitchen_notes: str | None = None
    subtotal: Decimal
    vat_amount: Decimal
    discount_amount: Decimal
    loyalty_discount_amount: Decimal = Decimal("0.00")
    loyalty_points_redeemed: int = 0
    loyalty_points_earned: int = 0
    loyalty_message: str | None = None
    grand_total: Decimal
    payment_method: PaymentMethod | None
    payment_status: PaymentStatus
    bill_number: str | None
    billed_at: datetime | None = None
    created_at: datetime
    items: list[OrderResponseItem] = []

    model_config = {"from_attributes": True}


class KotResponse(BaseModel):
    id: uuid.UUID
    order_id: uuid.UUID

    model_config = {"from_attributes": True}


class KotItemStatusUpdate(BaseModel):
    status: OrderItemStatus
