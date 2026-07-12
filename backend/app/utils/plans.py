from __future__ import annotations

from datetime import datetime, timedelta, timezone
import math

from app.core.security import utc_now
from app.models.domain import Cafe

TRIAL_DAYS = 14
PLAN_TIERS = {"trial", "starter", "growth", "business"}

# Features available per tier. 'trial' gets Growth-level access for 14 days.
TIER_FEATURES: dict[str, set[str]] = {
    "starter":  {"menu", "qr", "analytics_basic", "reports", "staff", "pos"},
    "growth":   {"menu", "qr", "analytics_basic", "tables", "orders", "kitchen", "pos", "reviews", "staff", "customers", "reports"},
    "business": {"menu", "qr", "analytics_basic", "tables", "orders", "kitchen", "pos", "reviews", "staff", "customers", "inventory", "loyalty", "streaks", "coupons", "reports", "customer_theme", "expenses"},
    "trial":    {"menu", "qr", "analytics_basic", "tables", "orders", "kitchen", "pos", "reviews", "staff", "customers", "inventory", "loyalty", "streaks", "coupons", "reports", "customer_theme", "expenses"},
}


def can_use_feature(tier: str, feature: str) -> bool:
    return feature in TIER_FEATURES.get(tier, TIER_FEATURES["trial"])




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