import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.utils.validation import SafeName, sanitize_plain_text


class CafeRegisterRequest(BaseModel):
    cafe_name: SafeName = Field(max_length=100)
    owner_name: str = Field(min_length=2, max_length=100)
    owner_email: EmailStr
    owner_password: str = Field(min_length=8, max_length=128)
    owner_phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")


class CafeRegisterResponse(BaseModel):
    cafe_id: uuid.UUID
    cafe_name: str
    slug: str
    admin_login_token: str
    login_url: str
    owner_user_id: uuid.UUID
    message: str

    model_config = {"from_attributes": True}


class CafeLoginResolveResponse(BaseModel):
    cafe_id: uuid.UUID
    cafe_name: str
    slug: str
    is_active: bool



class CafeRequestCreate(BaseModel):
    cafe_name: SafeName = Field(max_length=100)
    owner_name: str = Field(min_length=2, max_length=100)
    owner_email: EmailStr
    owner_phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")
    whatsapp_number: str | None = Field(default=None, max_length=32)
    location: str | None = Field(default=None, max_length=255)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("location")
    @classmethod
    def sanitize_location(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 255)

    @field_validator("notes")
    @classmethod
    def sanitize_notes(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 1000)


class CafeRequestResponse(BaseModel):
    id: uuid.UUID
    cafe_name: str
    owner_name: str
    owner_email: str
    owner_phone: str | None
    whatsapp_number: str | None
    location: str | None
    notes: str | None
    admin_message: str | None = None
    status: str
    reviewed_by: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CafeApproveRequest(BaseModel):
    temp_password: str = Field(min_length=8, max_length=128)
    message: str | None = Field(default=None, max_length=500)

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class CafeRejectRequest(BaseModel):
    message: str | None = Field(default=None, max_length=500)

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

class CafeProfileUpdate(BaseModel):
    name: SafeName | None = Field(default=None, max_length=100)
    name_ne: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    address: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)
    email: EmailStr | None = None
    image_url: str | None = Field(default=None, max_length=500)
    image_public_id: str | None = Field(default=None, max_length=255)
    logo_url: str | None = Field(default=None, max_length=500)

    @field_validator("description", "address")
    @classmethod
    def sanitize_text(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class CafeProfileResponse(BaseModel):
    name: str
    name_ne: str | None = None
    description: str | None = None
    address: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    image_url: str | None = None
    image_public_id: str | None = None
    logo_url: str | None = None
    plan_tier: str = "trial"
    plan_expires_at: datetime | None = None
    days_remaining: int | None = None

    model_config = {"from_attributes": True}


class CafePublicResponse(BaseModel):
    name: str
    name_ne: str | None = None
    description: str | None = None
    address: str | None = None
    phone: str | None = None
    image_url: str | None = None
    logo_url: str | None = None

    model_config = {"from_attributes": True}


class PublicMenuResponse(BaseModel):
    cafe: CafePublicResponse | None = None
    table: PublicTableResponse | None = None
    categories: list[CategoryResponse]
    items: list[MenuItemResponse]
    average_rating: Decimal | None = None
    review_count: int = 0

