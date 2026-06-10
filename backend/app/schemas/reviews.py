import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.domain import ReviewStatus
from app.utils.validation import sanitize_plain_text


class ReviewCreate(BaseModel):
    cafe_id: uuid.UUID
    order_id: uuid.UUID | None = None
    menu_item_id: uuid.UUID | None = None
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=1000)

    @field_validator("comment")
    @classmethod
    def sanitize_comment(cls, value: str) -> str:
        return sanitize_plain_text(value, 1000) or ""


class ReviewModerationUpdate(BaseModel):
    status: ReviewStatus


class ReviewReplyCreate(BaseModel):
    owner_reply: str = Field(min_length=1, max_length=1000)

    @field_validator("owner_reply")
    @classmethod
    def sanitize_reply(cls, value: str) -> str:
        return sanitize_plain_text(value, 1000) or ""


class ReviewResponse(BaseModel):
    id: uuid.UUID
    cafe_id: uuid.UUID
    customer_user_id: uuid.UUID
    order_id: uuid.UUID | None
    menu_item_id: uuid.UUID | None
    rating: int
    comment: str
    status: ReviewStatus
    owner_reply: str | None
    replied_by_id: uuid.UUID | None
    replied_at: datetime | None
    created_at: datetime
    updated_at: datetime
    customer_name: str | None = None

    model_config = {"from_attributes": True}
