import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.utils.menu_specials import is_menu_special_active, menu_effective_price, menu_special_discount_amount

from app.utils.validation import CLOUDINARY_URL_RE, SafeName, sanitize_plain_text


class CategoryCreate(BaseModel):
    name_en: SafeName = Field(max_length=100)
    name_ne: SafeName = Field(max_length=100)
    sort_order: int = Field(default=0, ge=0, le=9999)
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name_en: SafeName | None = Field(default=None, max_length=100)
    name_ne: SafeName | None = Field(default=None, max_length=100)
    sort_order: int | None = Field(default=None, ge=0, le=9999)
    is_active: bool | None = None


class CategoryResponse(BaseModel):
    id: uuid.UUID
    name_en: str
    name_ne: str
    sort_order: int
    is_active: bool
    translated_name: str | None = None

    model_config = {"from_attributes": True}


class MenuItemCreate(BaseModel):
    category_id: uuid.UUID
    name_en: SafeName = Field(max_length=100)
    name_ne: SafeName = Field(max_length=100)
    description_en: str | None = Field(default=None, max_length=500)
    description_ne: str | None = Field(default=None, max_length=500)
    price: Decimal = Field(gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    image_url: str | None = Field(default=None, max_length=500)
    image_public_id: str | None = Field(default=None, max_length=255)
    is_available: bool = True
    is_featured: bool = False
    is_todays_special: bool = False
    special_note: str | None = Field(default=None, max_length=200)
    special_event_name: str | None = Field(default=None, max_length=100)
    special_discount_type: Literal["percentage", "flat"] | None = None
    special_discount_value: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    special_starts_at: datetime | None = None
    special_ends_at: datetime | None = None
    preparation_time_mins: int = Field(default=10, ge=0, le=240)

    @field_validator("description_en", "description_ne")
    @classmethod
    def sanitize_description(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

    @field_validator("special_note")
    @classmethod
    def sanitize_special_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)

    @field_validator("special_event_name")
    @classmethod
    def sanitize_special_event_name(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 100)

    @model_validator(mode="after")
    def validate_special(self) -> "MenuItemCreate":
        validate_special_window(self.special_starts_at, self.special_ends_at)
        validate_special_discount(self.special_discount_type, self.special_discount_value)
        return self

    @field_validator("image_url")
    @classmethod
    def validate_cloudinary_url(cls, value: str | None) -> str | None:
        if value and not CLOUDINARY_URL_RE.match(value):
            raise ValueError("Only Cloudinary image URLs are allowed")
        return value


class MenuItemUpdate(BaseModel):
    category_id: uuid.UUID | None = None
    name_en: SafeName | None = Field(default=None, max_length=100)
    name_ne: SafeName | None = Field(default=None, max_length=100)
    description_en: str | None = Field(default=None, max_length=500)
    description_ne: str | None = Field(default=None, max_length=500)
    price: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    image_url: str | None = Field(default=None, max_length=500)
    image_public_id: str | None = Field(default=None, max_length=255)
    is_available: bool | None = None
    is_featured: bool | None = None
    is_todays_special: bool | None = None
    special_note: str | None = Field(default=None, max_length=200)
    special_event_name: str | None = Field(default=None, max_length=100)
    special_discount_type: Literal["percentage", "flat"] | None = None
    special_discount_value: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    special_starts_at: datetime | None = None
    special_ends_at: datetime | None = None
    preparation_time_mins: int | None = Field(default=None, ge=0, le=240)

    @field_validator("description_en", "description_ne")
    @classmethod
    def sanitize_description(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

    @field_validator("special_note")
    @classmethod
    def sanitize_special_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)

    @field_validator("special_event_name")
    @classmethod
    def sanitize_special_event_name(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 100)

    @model_validator(mode="after")
    def validate_special(self) -> "MenuItemUpdate":
        validate_special_window(self.special_starts_at, self.special_ends_at)
        validate_special_discount(self.special_discount_type, self.special_discount_value)
        return self

    @field_validator("image_url")
    @classmethod
    def validate_cloudinary_url(cls, value: str | None) -> str | None:
        if value and not CLOUDINARY_URL_RE.match(value):
            raise ValueError("Only Cloudinary image URLs are allowed")
        return value


class MenuItemToggle(BaseModel):
    is_available: bool


def validate_special_window(starts_at: datetime | None, ends_at: datetime | None) -> None:
    if starts_at and ends_at and ends_at <= starts_at:
        raise ValueError("Special end time must be after the start time")


def validate_special_discount(discount_type: str | None, discount_value: Decimal | None) -> None:
    if discount_type is None and discount_value is not None:
        raise ValueError("Choose a special discount type")
    if discount_type is not None and discount_value is None:
        raise ValueError("Enter a special discount value")
    if discount_type == "percentage" and discount_value is not None and discount_value > Decimal("100.00"):
        raise ValueError("Percentage discount cannot exceed 100")


class MenuItemSpecialToggle(BaseModel):
    is_todays_special: bool
    special_note: str | None = Field(default=None, max_length=200)
    special_event_name: str | None = Field(default=None, max_length=100)
    special_discount_type: Literal["percentage", "flat"] | None = None
    special_discount_value: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"), multiple_of=Decimal("0.01"))
    special_starts_at: datetime | None = None
    special_ends_at: datetime | None = None

    @field_validator("special_note")
    @classmethod
    def sanitize_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)

    @field_validator("special_event_name")
    @classmethod
    def sanitize_event_name(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 100)

    @model_validator(mode="after")
    def validate_special(self) -> "MenuItemSpecialToggle":
        validate_special_window(self.special_starts_at, self.special_ends_at)
        validate_special_discount(self.special_discount_type, self.special_discount_value)
        return self


class MenuItemResponse(BaseModel):
    id: uuid.UUID
    category_id: uuid.UUID
    name_en: str
    name_ne: str
    description_en: str | None
    description_ne: str | None
    price: Decimal
    image_url: str | None
    is_available: bool
    is_featured: bool
    is_todays_special: bool = False
    special_note: str | None = None
    special_event_name: str | None = None
    special_discount_type: Literal["percentage", "flat"] | None = None
    special_discount_value: Decimal | None = None
    special_starts_at: datetime | None = None
    special_ends_at: datetime | None = None
    is_special_active: bool = False
    special_discount_amount: Decimal = Decimal("0.00")
    effective_price: Decimal | None = None
    preparation_time_mins: int
    translated_name: str | None = None
    translated_description: str | None = None

    @model_validator(mode="after")
    def add_special_pricing(self) -> "MenuItemResponse":
        self.is_special_active = is_menu_special_active(self)
        self.special_discount_amount = menu_special_discount_amount(self)
        self.effective_price = menu_effective_price(self)
        return self

    model_config = {"from_attributes": True}
