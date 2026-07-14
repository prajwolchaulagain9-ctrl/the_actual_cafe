from __future__ import annotations

from datetime import datetime, timedelta, timezone
import math

from app.core.security import utc_now
from app.models.domain import Cafe

TRIAL_DAYS = 14
PLAN_TIERS = {"trial", "subscribed"}

FULL_FEATURES: set[str] = {
    "menu", "qr", "analytics_basic", "tables", "orders", "pos", "reviews",
    "staff", "customers", "inventory", "loyalty", "streaks", "coupons",
    "reports", "customer_theme", "expenses",
}

TIER_FEATURES: dict[str, set[str]] = {
    "trial": FULL_FEATURES,
    "subscribed": FULL_FEATURES,
}


def can_use_feature(tier: str, feature: str) -> bool:
    # All tiers (including legacy starter/growth/business) get full access
    return True




def ensure_aware(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def trial_expires_at() -> datetime:
    return utc_now() + timedelta(days=TRIAL_DAYS)

def paid_expires_at() -> datetime:
    return utc_now() + timedelta(days=30)


def days_remaining(expires_at: datetime | None) -> int | None:
    if expires_at is None:
        return None
    remaining_seconds = (ensure_aware(expires_at) - utc_now()).total_seconds()
    return max(0, math.ceil(remaining_seconds / 86400))


def sync_plan_status(cafe: Cafe) -> None:
    if cafe.plan_expires_at and ensure_aware(cafe.plan_expires_at) <= utc_now():
        cafe.is_active = False


def extend_plan(cafe: Cafe, days: int, tier: str | None = None) -> None:
    if days > 0:
        base = utc_now()
        if cafe.plan_expires_at and ensure_aware(cafe.plan_expires_at) > base:
            base = ensure_aware(cafe.plan_expires_at)
        cafe.plan_expires_at = base + timedelta(days=days)
        cafe.is_active = True
    if tier:
        cafe.plan_tier = tier