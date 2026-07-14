import uuid

from pydantic import BaseModel, Field

from app.models.domain import TableStatus
from app.utils.validation import SafeName


class TableCreate(BaseModel):
    name: SafeName = Field(max_length=100)
    capacity: int = Field(ge=1, le=99)
    floor: SafeName | None = Field(default=None, max_length=50)


class TableUpdate(BaseModel):
    name: SafeName | None = Field(default=None, max_length=100)
    capacity: int | None = Field(default=None, ge=1, le=99)
    floor: SafeName | None = Field(default=None, max_length=50)


class TableStatusUpdate(BaseModel):
    status: TableStatus


class TableResponse(BaseModel):
    id: uuid.UUID
    name: str
    capacity: int
    floor: str | None
    status: TableStatus
    qr_token: str
    qr_code_url: str | None
    assigned_staff_id: uuid.UUID | None = None
    assigned_staff_name: str | None = None

    model_config = {"from_attributes": True}


class PublicTableResponse(BaseModel):
    id: uuid.UUID
    name: str
    capacity: int
    floor: str | None
    status: TableStatus

    model_config = {"from_attributes": True}
