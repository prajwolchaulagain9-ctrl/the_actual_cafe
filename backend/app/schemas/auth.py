import re
import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.domain import UserRole

PASSWORD_UPPER_RE = re.compile(r"[A-Z]")
PASSWORD_NUMBER_RE = re.compile(r"\d")
PASSWORD_SPECIAL_RE = re.compile(r"[^A-Za-z0-9]")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)
    cafe_id: uuid.UUID | None = None
    intent: str | None = Field(default=None, pattern=r"^(customer|staff)$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class StaffLoginRequest(BaseModel):
    staff_id: str = Field(min_length=1, max_length=20)
    password: str = Field(min_length=1, max_length=256)
    cafe_id: uuid.UUID


class CustomerRegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()



class PhoneUpdateRequest(BaseModel):
    phone: str = Field(pattern=r"^(97|98)\d{8}$")


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, pattern=r"^(97|98)\d{8}$")

class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class PasswordSetRequest(BaseModel):
    token: str = Field(pattern=r"^[A-Fa-f0-9]{32}$")
    new_password: str = Field(min_length=8, max_length=128)


class OAuthCompleteRequest(BaseModel):
    ticket: str = Field(min_length=16, max_length=256, pattern=r"^[A-Za-z0-9_-]+$")


class UserResponse(BaseModel):
    id: uuid.UUID
    name: str
    email: EmailStr
    role: UserRole
    phone: str | None = None
    is_active: bool
    last_login_at: datetime | None = None
    password_changed_at: datetime
    created_at: datetime
    updated_at: datetime
    cafe_id: uuid.UUID | None = None

    model_config = {"from_attributes": True}


class AuthMeResponse(BaseModel):
    user: UserResponse


class AuthMessageResponse(BaseModel):
    message: str


class OtpSendRequest(BaseModel):
    email: EmailStr
    purpose: str = Field(default="email_verify", pattern=r"^(email_verify|password_reset)$")


class OtpVerifyRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    purpose: str = Field(default="email_verify", pattern=r"^(email_verify|password_reset)$")


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)


def validate_password_policy(password: str, name: str, email: str) -> list[str]:
    errors: list[str] = []
    lowered = password.lower()
    email_local = email.split("@", 1)[0].lower()
    name_parts = [part.lower() for part in re.split(r"\s+", name.strip()) if len(part) >= 3]
    if len(password) < 8:
        errors.append("Password must be at least 8 characters.")
    if not PASSWORD_UPPER_RE.search(password):
        errors.append("Password must include at least one uppercase letter.")
    if not PASSWORD_NUMBER_RE.search(password):
        errors.append("Password must include at least one number.")
    if not PASSWORD_SPECIAL_RE.search(password):
        errors.append("Password must include at least one special character.")
    if email_local and email_local in lowered:
        errors.append("Password cannot contain your email.")
    if any(part in lowered for part in name_parts):
        errors.append("Password cannot contain your name.")
    return errors
