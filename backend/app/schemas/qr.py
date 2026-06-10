import uuid

from pydantic import BaseModel

from app.schemas.cafes import CafePublicResponse
from app.schemas.tables import PublicTableResponse


class QrResolveResponse(BaseModel):
    cafe: CafePublicResponse
    table: PublicTableResponse
    customer_url: str
    qr_token: str


class QrRegenerateResponse(BaseModel):
    table_id: uuid.UUID
    qr_token: str
    customer_url: str
