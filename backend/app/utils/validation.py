import re
from decimal import Decimal, ROUND_HALF_UP

import bleach
from pydantic import AfterValidator
from typing_extensions import Annotated

NEPAL_PHONE_RE = re.compile(r"^(97|98)\d{8}$")
NO_HTML_RE = re.compile(r"^[^<>]*$")
QR_TOKEN_RE = re.compile(r"^[A-Fa-f0-9]{32}$")
CLOUDINARY_URL_RE = re.compile(r"^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/.+")


def strip_text(value: str) -> str:
    return value.strip()


def reject_html(value: str) -> str:
    value = value.strip()
    if not NO_HTML_RE.match(value):
        raise ValueError("HTML tags are not allowed")
    return value


def sanitize_plain_text(value: str | None, max_length: int) -> str | None:
    if value is None:
        return None
    cleaned = bleach.clean(value.strip(), tags=[], attributes={}, strip=True)
    return cleaned[:max_length]


def money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


SafeName = Annotated[str, AfterValidator(reject_html)]

