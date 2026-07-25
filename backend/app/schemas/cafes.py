import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.schemas.menu import CategoryResponse, MenuItemResponse
from app.schemas.tables import PublicTableResponse
from app.utils.validation import SafeName, sanitize_plain_text

CUSTOMER_THEME_PRESETS = {"custom", "classic", "modern", "bold", "himalayan", "newari", "matcha", "espresso", "midnight", "rose", "mint", "sunset", "royal", "minimal", "candy", "forest", "ocean", "lavender", "copper", "paper", "neon", "terracotta", "mono-luxe", "bubble"}
CUSTOMER_THEME_FONTS = {"fraunces-satoshi", "sora", "inter", "nunito", "dm-sans", "playfair", "jakarta", "devanagari"}
CUSTOMER_THEME_LAYOUTS = {"hero-grid", "compact-list", "visual-cards"}
CUSTOMER_THEME_RADII = {"soft", "rounded", "square"}
CUSTOMER_THEME_DENSITIES = {"comfortable", "compact", "spacious"}
HEX_COLOR_PATTERN = r"^#[0-9A-Fa-f]{6}$"
DEFAULT_CUSTOMER_THEME = {
    "preset": "classic",
    "font": "fraunces-satoshi",
    "layout": "hero-grid",
    "primary": "#92400E",
    "accent": "#F59E0B",
    "background": "#FFFBF3",
    "surface": "#FFFFFF",
    "text": "#1C1208",
    "radius": "rounded",
    "density": "comfortable",
    "hero_title": "Fresh cafe favourites, ready when you are",
    "hero_subtitle": "Browse the menu, order faster, and keep the experience branded to your cafe.",
    "menu_label": "Menu",
    "specials_title": "Today's Special",
    "reviews_title": "Reviews",
    "loyalty_title": "Rewards",
    "checkout_label": "View order",
    "show_specials": True,
    "show_reviews": True,
    "show_loyalty": True,
    "show_coupons": True,
    "show_streaks": True,
    "show_category_tabs": True,
    "show_item_descriptions": True,
    "show_item_images": True,
    "show_logo_badge": True,
    "show_store_contact": True,
    "show_order_cta": True,
}


class CustomerTheme(BaseModel):
    preset: str = Field(default=DEFAULT_CUSTOMER_THEME["preset"])
    font: str = Field(default=DEFAULT_CUSTOMER_THEME["font"])
    layout: str = Field(default=DEFAULT_CUSTOMER_THEME["layout"])
    primary: str = Field(default=DEFAULT_CUSTOMER_THEME["primary"], pattern=HEX_COLOR_PATTERN)
    accent: str = Field(default=DEFAULT_CUSTOMER_THEME["accent"], pattern=HEX_COLOR_PATTERN)
    background: str = Field(default=DEFAULT_CUSTOMER_THEME["background"], pattern=HEX_COLOR_PATTERN)
    surface: str = Field(default=DEFAULT_CUSTOMER_THEME["surface"], pattern=HEX_COLOR_PATTERN)
    text: str = Field(default=DEFAULT_CUSTOMER_THEME["text"], pattern=HEX_COLOR_PATTERN)
    radius: str = Field(default=DEFAULT_CUSTOMER_THEME["radius"])
    density: str = Field(default=DEFAULT_CUSTOMER_THEME["density"])
    hero_title: str = Field(default=DEFAULT_CUSTOMER_THEME["hero_title"], max_length=120)
    hero_subtitle: str = Field(default=DEFAULT_CUSTOMER_THEME["hero_subtitle"], max_length=220)
    menu_label: str = Field(default=DEFAULT_CUSTOMER_THEME["menu_label"], max_length=50)
    specials_title: str = Field(default=DEFAULT_CUSTOMER_THEME["specials_title"], max_length=80)
    reviews_title: str = Field(default=DEFAULT_CUSTOMER_THEME["reviews_title"], max_length=80)
    loyalty_title: str = Field(default=DEFAULT_CUSTOMER_THEME["loyalty_title"], max_length=80)
    checkout_label: str = Field(default=DEFAULT_CUSTOMER_THEME["checkout_label"], max_length=50)
    show_specials: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_specials"])
    show_reviews: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_reviews"])
    show_loyalty: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_loyalty"])
    show_coupons: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_coupons"])
    show_streaks: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_streaks"])
    show_category_tabs: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_category_tabs"])
    show_item_descriptions: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_item_descriptions"])
    show_item_images: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_item_images"])
    show_logo_badge: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_logo_badge"])
    show_store_contact: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_store_contact"])
    show_order_cta: bool = Field(default=DEFAULT_CUSTOMER_THEME["show_order_cta"])

    @field_validator("preset")
    @classmethod
    def validate_preset(cls, value: str) -> str:
        if value not in CUSTOMER_THEME_PRESETS:
            raise ValueError("Invalid customer theme preset")
        return value

    @field_validator("font")
    @classmethod
    def validate_font(cls, value: str) -> str:
        if value not in CUSTOMER_THEME_FONTS:
            raise ValueError("Invalid customer theme font")
        return value

    @field_validator("layout")
    @classmethod
    def validate_layout(cls, value: str) -> str:
        if value not in CUSTOMER_THEME_LAYOUTS:
            raise ValueError("Invalid customer theme layout")
        return value

    @field_validator("radius")
    @classmethod
    def validate_radius(cls, value: str) -> str:
        if value not in CUSTOMER_THEME_RADII:
            raise ValueError("Invalid customer theme radius")
        return value

    @field_validator("density")
    @classmethod
    def validate_density(cls, value: str) -> str:
        if value not in CUSTOMER_THEME_DENSITIES:
            raise ValueError("Invalid customer theme density")
        return value

    @field_validator("primary", "accent", "background", "surface", "text")
    @classmethod
    def normalize_hex(cls, value: str) -> str:
        return value.upper()

    @field_validator("hero_title", "hero_subtitle", "menu_label", "specials_title", "reviews_title", "loyalty_title", "checkout_label")
    @classmethod
    def sanitize_copy(cls, value: str) -> str:
        return sanitize_plain_text(value, 220) or ""

    @model_validator(mode="before")
    @classmethod
    def apply_defaults(cls, value):
        if value is None:
            return DEFAULT_CUSTOMER_THEME.copy()
        if isinstance(value, dict):
            return {**DEFAULT_CUSTOMER_THEME, **value}
        return value


def normalize_customer_theme(value: dict | CustomerTheme | None) -> dict:
    return CustomerTheme.model_validate(value or DEFAULT_CUSTOMER_THEME).model_dump()

class CafeRegisterRequest(BaseModel):
    cafe_name: SafeName = Field(max_length=100)
    owner_name: str = Field(min_length=2, max_length=100)
    owner_email: EmailStr
    owner_password: str = Field(min_length=8, max_length=128)
    owner_phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")


class CafeRegisterResponse(BaseModel):
    cafe_id: uuid.UUID
    cafe_name: str
    slug: str
    admin_login_token: str
    login_url: str
    owner_user_id: uuid.UUID
    message: str

    model_config = {"from_attributes": True}


class CafeLoginResolveResponse(BaseModel):
    cafe_id: uuid.UUID
    cafe_name: str
    slug: str
    is_active: bool
    logo_url: str | None = None



class CafeRequestCreate(BaseModel):
    cafe_name: SafeName = Field(max_length=100)
    owner_name: str = Field(min_length=2, max_length=100)
    owner_email: EmailStr
    owner_phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")
    whatsapp_number: str | None = Field(default=None, max_length=32)
    location: str | None = Field(default=None, max_length=255)
    notes: str | None = Field(default=None, max_length=1000)
    table_count: int | None = Field(default=None, ge=1, le=200)
    requested_plan_tier: str = Field(default="trial", max_length=20)

    @field_validator("requested_plan_tier")
    @classmethod
    def validate_requested_plan_tier(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in {"trial", "starter", "growth", "business"}:
            raise ValueError("Requested plan tier must be trial, starter, growth, or business")
        return normalized

    @field_validator("location")
    @classmethod
    def sanitize_location(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 255)

    @field_validator("notes")
    @classmethod
    def sanitize_notes(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 1000)


class CafeRequestResponse(BaseModel):
    id: uuid.UUID
    cafe_name: str
    owner_name: str
    owner_email: str
    owner_phone: str | None
    whatsapp_number: str | None
    location: str | None
    notes: str | None
    table_count: int | None = None
    requested_plan_tier: str
    admin_message: str | None = None
    status: str
    reviewed_by: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CafeApproveRequest(BaseModel):
    temp_password: str = Field(min_length=8, max_length=128)
    message: str | None = Field(default=None, max_length=500)

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)


class CafeRejectRequest(BaseModel):
    message: str | None = Field(default=None, max_length=500)

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 500)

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
    customer_theme: CustomerTheme | None = None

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
    customer_theme: CustomerTheme = Field(default_factory=CustomerTheme)
    plan_tier: str = "trial"
    plan_expires_at: datetime | None = None
    days_remaining: int | None = None
    max_tables: int | None = None

    model_config = {"from_attributes": True}


class CafeBranchCreate(BaseModel):
    name: SafeName = Field(max_length=100)
    address: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)
    email: EmailStr | None = None

    @field_validator("address")
    @classmethod
    def sanitize_address(cls, value: str | None) -> str | None:
        return sanitize_plain_text(value, 255)


class CafeBranchResponse(BaseModel):
    id: uuid.UUID
    brand_id: uuid.UUID
    name: str
    slug: str
    admin_login_token: str
    is_active: bool
    plan_tier: str
    plan_expires_at: datetime | None = None
    days_remaining: int | None = None
    address: str | None = None
    phone: str | None = None
    email: EmailStr | None = None
    created_at: datetime
    max_tables: int | None = None

    model_config = {"from_attributes": True}


class CafeBrandResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    owner_user_id: uuid.UUID | None = None
    branches: list[CafeBranchResponse] = Field(default_factory=list)
    branch_count: int = 0
    max_branches: int | None = None

    model_config = {"from_attributes": True}


class BrandBranchesResponse(BaseModel):
    brand: CafeBrandResponse
    active_branch_id: uuid.UUID | None = None


class CafePublicResponse(BaseModel):
    id: uuid.UUID
    name: str
    name_ne: str | None = None
    description: str | None = None
    address: str | None = None
    phone: str | None = None
    image_url: str | None = None
    logo_url: str | None = None
    customer_theme: CustomerTheme = Field(default_factory=CustomerTheme)
    plan_tier: str = "trial"

    model_config = {"from_attributes": True}


class PublicMenuResponse(BaseModel):
    cafe: CafePublicResponse | None = None
    table: PublicTableResponse | None = None
    categories: list[CategoryResponse]
    items: list[MenuItemResponse]
    average_rating: Decimal | None = None
    review_count: int = 0
    enabled_locales: list[str] = ["en", "ne"]


SUPPORTED_LOCALES = {"en", "ne", "ja", "zh", "ko", "hi", "th", "fr", "de", "es", "ar", "ru"}


class LocaleSettingsUpdate(BaseModel):
    enabled_locales: list[str] = Field(..., min_length=1, max_length=12)

    @field_validator("enabled_locales")
    @classmethod
    def validate_locales(cls, v: list[str]) -> list[str]:
        if "en" not in v:
            raise ValueError("English (en) must always be enabled")
        for loc in v:
            if loc not in SUPPORTED_LOCALES:
                raise ValueError(f"Unsupported locale: {loc}")
        return list(dict.fromkeys(v))

