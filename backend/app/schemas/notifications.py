import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.domain import NotificationRecipientRole, NotificationStatus


class NotificationResponse(BaseModel):
    id: uuid.UUID
    order_id: uuid.UUID | None
    recipient_role: NotificationRecipientRole | None
    recipient_user_id: uuid.UUID | None
    guest_session_id: str | None
    event_type: str
    title: str
    message: str
    status: NotificationStatus
    read_at: datetime | None
    delivered_at: datetime | None
    acknowledged_at: datetime | None
    escalated: bool
    delivery_attempts: int
    last_delivery_attempt_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}

