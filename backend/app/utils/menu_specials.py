from datetime import datetime, timezone
from decimal import Decimal

from app.utils.validation import money


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def is_menu_special_active(item: object, now: datetime | None = None) -> bool:
    if not bool(getattr(item, "is_todays_special", False)):
        return False
    current = _as_utc(now or datetime.now(timezone.utc))
    starts_at = _as_utc(getattr(item, "special_starts_at", None))
    ends_at = _as_utc(getattr(item, "special_ends_at", None))
    if starts_at and current < starts_at:
        return False
    if ends_at and current > ends_at:
        return False
    return True


def menu_special_discount_amount(item: object, now: datetime | None = None) -> Decimal:
    if not is_menu_special_active(item, now):
        return Decimal("0.00")
    discount_type = getattr(item, "special_discount_type", None)
    raw_value = getattr(item, "special_discount_value", None)
    if not discount_type or raw_value is None:
        return Decimal("0.00")
    price = money(Decimal(getattr(item, "price")))
    value = Decimal(raw_value)
    if discount_type == "percentage":
        amount = price * value / Decimal("100")
    elif discount_type == "flat":
        amount = value
    else:
        return Decimal("0.00")
    return money(min(max(amount, Decimal("0.00")), price))


def menu_effective_price(item: object, now: datetime | None = None) -> Decimal:
    price = money(Decimal(getattr(item, "price")))
    return money(price - menu_special_discount_amount(item, now))
