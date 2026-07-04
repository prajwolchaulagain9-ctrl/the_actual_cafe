from datetime import UTC, datetime

import pytest

from app.models.domain import User, UserRole
from app.core.security import verify_password
from seed import PASSWORD, get_or_create_user


class FakeResult:
    def __init__(self, user):
        self.user = user

    def scalar_one_or_none(self):
        return self.user


class FakeDb:
    def __init__(self, user):
        self.user = user
        self.added = []
        self.flushed = False

    async def execute(self, _query):
        return FakeResult(self.user)

    def add(self, value):
        self.added.append(value)

    async def flush(self):
        self.flushed = True


@pytest.mark.asyncio
async def test_seed_resets_existing_demo_user_password_and_lock_state():
    user = User(
        name="Old Name",
        email="owner@swadlink.com",
        password_hash="broken",
        role=UserRole.customer,
        is_active=False,
        failed_login_attempts=9,
        locked_until=datetime(9999, 12, 31, tzinfo=UTC),
    )

    updated = await get_or_create_user(
        FakeDb(user),
        name="Aarav Shrestha",
        email="owner@swadlink.com",
        role=UserRole.cafe_owner,
        phone="9801000001",
    )

    assert updated is user
    assert updated.name == "Aarav Shrestha"
    assert updated.role == UserRole.cafe_owner
    assert updated.is_active is True
    assert updated.failed_login_attempts == 0
    assert updated.locked_until is None
    assert verify_password(PASSWORD, updated.password_hash)
