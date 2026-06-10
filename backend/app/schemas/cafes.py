import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.utils.validation import SafeName, sanitize_plain_text


class CafeCreate(BaseModel):
    name: SafeName = Field(max_length=120)
    slug: str | None = Field(default=None, max_length=140, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str | None = Field(default=None, max_length=500)
    address: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)
    email: EmailStr | None = None
    image_url: str | None = Field(default=None, max_length=500)
    owner_id: uuid.UUID | None = None
    is_active: bool = True

    @field_validator("description", "address")
    @classmethod
    def sanitize_text(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class CafeUpdate(BaseModel):
    name: SafeName | None = Field(default=None, max_length=120)
    slug: str | None = Field(default=None, max_length=140, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str | None = Field(default=None, max_length=500)
    address: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)
    email: EmailStr | None = None
    image_url: str | None = Field(default=None, max_length=500)
    owner_id: uuid.UUID | None = None
    is_active: bool | None = None

    @field_validator("description", "address")
    @classmethod
    def sanitize_text(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class CafeResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    address: str | None
    phone: str | None
    email: EmailStr | None
    image_url: str | None
    owner_id: uuid.UUID | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CafePublicResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    address: str | None
    phone: str | None
    image_url: str | None

    model_config = {"from_attributes": True}


class CafePublicMenuResponse(BaseModel):
    cafe: CafePublicResponse
    table: PublicTableResponse | None = None
    categories: list[CategoryResponse]
    items: list[MenuItemResponse]
    average_rating: Decimal | None = None
    review_count: int = 0
