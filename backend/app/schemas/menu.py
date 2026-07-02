import uuid
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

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
    preparation_time_mins: int = Field(default=10, ge=0, le=240)

    @field_validator("description_en", "description_ne")
    @classmethod
    def sanitize_description(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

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
    preparation_time_mins: int | None = Field(default=None, ge=0, le=240)

    @field_validator("description_en", "description_ne")
    @classmethod
    def sanitize_description(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

    @field_validator("special_note")
    @classmethod
    def sanitize_special_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)

    @field_validator("image_url")
    @classmethod
    def validate_cloudinary_url(cls, value: str | None) -> str | None:
        if value and not CLOUDINARY_URL_RE.match(value):
            raise ValueError("Only Cloudinary image URLs are allowed")
        return value


class MenuItemToggle(BaseModel):
    is_available: bool


class MenuItemSpecialToggle(BaseModel):
    is_todays_special: bool
    special_note: str | None = Field(default=None, max_length=200)

    @field_validator("special_note")
    @classmethod
    def sanitize_note(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 200)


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
    preparation_time_mins: int

    model_config = {"from_attributes": True}
