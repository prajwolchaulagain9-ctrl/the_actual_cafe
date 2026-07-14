import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.domain import AuditStatus, DiscountType, KhataTransactionType, UserRole
from app.utils.validation import NEPAL_PHONE_RE, SafeName, sanitize_plain_text


class StaffCreate(BaseModel):
    username: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=6, max_length=128)


class StaffUpdate(BaseModel):
    name: SafeName | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, pattern=NEPAL_PHONE_RE.pattern)
    is_active: bool | None = None


class StaffResponse(BaseModel):
    id: uuid.UUID
    name: str
    staff_id: str | None = None
    role: UserRole
    phone: str | None
    is_active: bool
    can_view_analytics: bool = False
    last_login_at: datetime | None
    is_locked: bool

    model_config = {"from_attributes": True}


class StaffAnalyticsPermission(BaseModel):
    can_view_analytics: bool


class StaffCreateResponse(BaseModel):
    staff: StaffResponse
    setup_link: str = ""


class StaffHandoffNoteCreate(BaseModel):
    note: str = Field(min_length=3, max_length=2000)

    @field_validator("note")
    @classmethod
    def sanitize_note(cls, value: str) -> str:
        sanitized = sanitize_plain_text(value, 2000)
        return sanitized or ""


class StaffHandoffNoteResponse(BaseModel):
    actor_name: str | None = None
    actor_role: str | None = None
    note: str
    created_at: datetime


class StaffShiftSummaryResponse(BaseModel):
    today_orders: int
    completed_orders: int
    pending_orders: int
    ready_orders: int
    preparing_orders: int
    today_revenue: Decimal
    average_ticket: Decimal
    latest_orders: list["CustomerCrmOrderResponse"] = []
    notes: list[StaffHandoffNoteResponse] = []


class CustomerCreate(BaseModel):
    user_id: uuid.UUID | None = None
    name: SafeName | None = Field(default=None, max_length=100)
    phone: str = Field(pattern=NEPAL_PHONE_RE.pattern)
    email: EmailStr | None = None


class CustomerResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None = None
    name: str | None
    phone: str
    email: EmailStr | None
    khata_balance: Decimal
    total_visits: int
    total_spent: Decimal
    created_at: datetime

    model_config = {"from_attributes": True}


class CustomerNotesUpdate(BaseModel):
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("note")
    @classmethod
    def sanitize_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 2000)


class CustomerCrmOrderResponse(BaseModel):
    id: uuid.UUID
    created_at: datetime
    grand_total: Decimal
    status: str
    payment_status: str
    item_count: int


class CustomerKhataTransactionResponse(BaseModel):
    id: uuid.UUID
    type: KhataTransactionType
    amount: Decimal
    description: str | None
    created_at: datetime
    staff_name: str | None = None


class WhatsAppTemplateResponse(BaseModel):
    id: str
    label: str
    text: str


class CustomerWhatsAppInfoResponse(BaseModel):
    phone: str | None
    customer_name: str | None = None
    templates: list[WhatsAppTemplateResponse] = []


class CustomerCrmResponse(BaseModel):
    customer: CustomerResponse
    note: str | None = None
    note_updated_at: datetime | None = None
    note_updated_by: str | None = None
    last_visit_at: datetime | None = None
    average_order_value: Decimal = Decimal("0.00")
    visit_frequency_days: Decimal | None = None
    loyalty_points_balance: int = 0
    favorite_item_name: str | None = None
    favorite_item_count: int = 0
    recent_orders: list[CustomerCrmOrderResponse] = []
    khata_transactions: list[CustomerKhataTransactionResponse] = []


class CustomerVisitDayResponse(BaseModel):
    day: str
    visits: int
    unique_customers: int


class CustomerVisitAnalyticsResponse(BaseModel):
    range_days: int
    total_visits: int
    today_visits: int
    unique_customers: int
    active_customers: int
    returning_customers: int
    daily: list[CustomerVisitDayResponse] = []


class KhataTransactionRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0.00"), le=Decimal("999999.99"), multiple_of=Decimal("0.01"))
    description: str | None = Field(default=None, max_length=500)

    @field_validator("description")
    @classmethod
    def sanitize_description(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class InventoryCreate(BaseModel):
    name: SafeName = Field(max_length=100)
    unit: SafeName = Field(max_length=30)
    current_stock: Decimal = Field(ge=Decimal("0.00"), multiple_of=Decimal("0.01"))
    min_threshold: Decimal = Field(ge=Decimal("0.00"), multiple_of=Decimal("0.01"))
    cost_per_unit: Decimal = Field(ge=Decimal("0.00"), multiple_of=Decimal("0.01"))


class InventoryUpdate(BaseModel):
    name: SafeName | None = Field(default=None, max_length=100)
    unit: SafeName | None = Field(default=None, max_length=30)
    current_stock: Decimal | None = Field(default=None, ge=Decimal("0.00"), multiple_of=Decimal("0.01"))
    min_threshold: Decimal | None = Field(default=None, ge=Decimal("0.00"), multiple_of=Decimal("0.01"))
    cost_per_unit: Decimal | None = Field(default=None, ge=Decimal("0.00"), multiple_of=Decimal("0.01"))


class InventoryResponse(BaseModel):
    id: uuid.UUID
    name: str
    unit: str
    current_stock: Decimal
    min_threshold: Decimal
    cost_per_unit: Decimal

    model_config = {"from_attributes": True}


class SettingsUpdate(BaseModel):
    cafe_name: SafeName = Field(max_length=100)
    cafe_name_ne: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    address: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, pattern=NEPAL_PHONE_RE.pattern)
    email: EmailStr | None = None
    pan_number: str | None = Field(default=None, pattern=r"^\d{9}$")
    vat_percentage: Decimal = Field(default=Decimal("13.00"), ge=Decimal("0.00"), le=Decimal("100.00"), multiple_of=Decimal("0.01"))
    receipt_footer_en: str | None = Field(default=None, max_length=500)
    receipt_footer_ne: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    image_url: str | None = Field(default=None, max_length=500)
    image_public_id: str | None = Field(default=None, max_length=255)
    esewa_id: str | None = Field(default=None, max_length=100)
    khalti_public_key: str | None = Field(default=None, max_length=255)


class SettingsResponse(BaseModel):
    id: int | None = None
    cafe_name: str
    cafe_name_ne: str | None
    description: str | None = None
    address: str | None
    phone: str | None
    email: EmailStr | None
    pan_number: str | None
    vat_percentage: Decimal
    currency: str
    receipt_footer_en: str | None
    receipt_footer_ne: str | None
    logo_url: str | None
    image_url: str | None = None
    image_public_id: str | None = None
    timezone: str
    esewa_id: str | None
    khalti_public_key: str | None


class AuditLogResponse(BaseModel):
    id: uuid.UUID
    actor_id: uuid.UUID | None
    actor_role: str | None
    action: str
    resource_type: str | None
    resource_id: str | None
    old_value: dict | None
    new_value: dict | None
    status: AuditStatus
    created_at: datetime

    model_config = {"from_attributes": True}
