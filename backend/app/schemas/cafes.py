from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.utils.validation import SafeName, sanitize_plain_text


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
