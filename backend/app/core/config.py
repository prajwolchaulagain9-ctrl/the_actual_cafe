import json
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = Field(alias="DATABASE_URL")
    redis_url: str = Field(alias="REDIS_URL")
    jwt_secret_key: str = Field(alias="JWT_SECRET_KEY", min_length=64)
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(default=15, alias="ACCESS_TOKEN_EXPIRE_MINUTES")
    staff_access_token_expire_minutes: int = Field(default=1440, alias="STAFF_ACCESS_TOKEN_EXPIRE_MINUTES")
    refresh_token_expire_days: int = Field(default=7, alias="REFRESH_TOKEN_EXPIRE_DAYS")
    encryption_key: str = Field(alias="ENCRYPTION_KEY")
    cloudinary_cloud_name: str = Field(alias="CLOUDINARY_CLOUD_NAME")
    cloudinary_api_key: str = Field(alias="CLOUDINARY_API_KEY")
    cloudinary_api_secret: str = Field(alias="CLOUDINARY_API_SECRET")
    allowed_origins_raw: str = Field(alias="ALLOWED_ORIGINS")
    environment: str = Field(default="development", alias="ENVIRONMENT")
    # Brevo (transactional email — brevo.com, free tier: 300 emails/day, no domain needed)
    sendgrid_api_key: str | None = Field(default=None, alias="BREVO_API_KEY")
    smtp_username: str | None = Field(default=None, alias="SMTP_USERNAME")
    smtp_from_name: str = Field(default="Swad Link", alias="SMTP_FROM_NAME")
    smtp_from_email: str | None = Field(default=None, alias="SMTP_FROM_EMAIL")

    google_oauth_client_id: str | None = Field(default=None, alias="GOOGLE_OAUTH_CLIENT_ID")
    google_oauth_client_secret: str | None = Field(default=None, alias="GOOGLE_OAUTH_CLIENT_SECRET")
    google_oauth_redirect_uri: str | None = Field(default=None, alias="GOOGLE_OAUTH_REDIRECT_URI")
    google_translate_api_key: str | None = Field(default=None, alias="GOOGLE_TRANSLATE_API_KEY")
    # Hard cap at 480 000 chars/month — intentionally below Google's 500 000 free-tier limit
    # to leave a safety buffer.  Increasing this past 500 000 accepts paid usage and is a
    # deliberate business decision that must never be the default.
    translation_char_limit_per_month: int = Field(default=480_000, alias="TRANSLATION_CHAR_LIMIT_PER_MONTH")
    # Max concurrent in-flight Google Translate requests per worker process.
    translation_max_concurrent: int = Field(default=5, alias="TRANSLATION_MAX_CONCURRENT")

    frontend_auth_redirect_url: str = Field(default="http://localhost:3000/auth/oauth/callback", alias="FRONTEND_AUTH_REDIRECT_URL")
    frontend_url: str = Field(default="http://localhost:3000", alias="FRONTEND_URL")
    platform_admin_email: str | None = Field(default=None, alias="PLATFORM_ADMIN_EMAIL")

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    @field_validator("database_url")
    @classmethod
    def require_async_postgres_driver(cls, value: str) -> str:
        if value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+asyncpg://", 1)
        return value

    @field_validator("jwt_algorithm")
    @classmethod
    def require_hs256(cls, value: str) -> str:
        if value != "HS256":
            raise ValueError("Only HS256 is supported by this application")
        return value

    @property
    def allowed_origins(self) -> list[str]:
        raw = self.allowed_origins_raw.strip()
        if raw.startswith("["):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(origin).strip() for origin in parsed if str(origin).strip()]
            except json.JSONDecodeError:
                pass
        return [origin.strip() for origin in self.allowed_origins_raw.split(",") if origin.strip()]

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.google_oauth_client_id and self.google_oauth_client_secret and self.google_oauth_redirect_uri)


@lru_cache
def get_settings() -> Settings:
    return Settings()
