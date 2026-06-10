from cryptography.fernet import Fernet

from app.core.config import get_settings


def _fernet() -> Fernet:
    return Fernet(get_settings().encryption_key.encode("utf-8"))


def encrypt_value(value: str | None) -> str | None:
    if not value:
        return value
    return _fernet().encrypt(value.encode("utf-8")).decode("utf-8")


def decrypt_value(value: str | None) -> str | None:
    if not value:
        return value
    return _fernet().decrypt(value.encode("utf-8")).decode("utf-8")


def mask_last4(value: str | None) -> str | None:
    if not value:
        return None
    clear = decrypt_value(value)
    if not clear:
        return None
    return f"****{clear[-4:]}"

