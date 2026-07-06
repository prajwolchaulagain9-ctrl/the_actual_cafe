from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.cafes import CafePublicResponse


class CustomerSummaryResponse(BaseModel):
    customer_name: str | None
    points_balance: int
    cafe: CafePublicResponse | None = None
    plan_tier: str | None = None
    active_order_id: uuid.UUID | None = None


class CustomerOrderAnalyticsPoint(BaseModel):
    label: str
    orders: int
    spend: Decimal


class CustomerTopItemAnalytics(BaseModel):
    menu_item_id: uuid.UUID
    name_en: str
    quantity: int
    spend: Decimal


class CustomerAnalyticsResponse(BaseModel):
    cafe_id: uuid.UUID | None = None
    current_streak: int = 0
    longest_streak: int = 0
    total_check_ins: int = 0
    total_orders: int = 0
    total_spend: Decimal = Decimal('0.00')
    average_order_value: Decimal = Decimal('0.00')
    highest_order_value: Decimal = Decimal('0.00')
    lowest_order_value: Decimal = Decimal('0.00')
    last_order_at: datetime | None = None
    chart: list[CustomerOrderAnalyticsPoint] = []
    top_items: list[CustomerTopItemAnalytics] = []
