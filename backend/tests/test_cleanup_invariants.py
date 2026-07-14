from datetime import UTC, timedelta
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi import HTTPException

from app.core.security import (
    CAFE_MANAGER_ROLES,
    STAFF_ROLES,
    require_plan_feature,
    user_has_role,
    user_is_customer,
    user_is_platform_admin,
    user_is_staff,
    utc_now,
)
from app.models.domain import Cafe, UserRole
from app.schemas.cafes import CustomerTheme, normalize_customer_theme
from app.utils.plans import can_use_feature

ROOT = Path(__file__).resolve().parents[2]


class DummyDb:
    def __init__(self, cafe):
        self.cafe = cafe
        self.committed = False

    async def get(self, model, ident):
        return self.cafe

    async def commit(self):
        self.committed = True


def user(role: UserRole, cafe_id='cafe-id'):
    return SimpleNamespace(role=role, cafe_id=cafe_id)


def test_deleted_files_have_no_remaining_references():
    deleted = {
        'frontend/fix_colors.js',
        'frontend/lib/auth.ts',
        'backend/unlock_admin.py',
        'backend/test_email.py',
        'backend/backfill_customers.py',
        'backend/backfill_cafes.py',
    }
    for rel_path in deleted:
        assert not (ROOT / rel_path).exists(), rel_path

    searchable = [ROOT / 'README.md', ROOT / 'HOW_IT_WORKS.md', ROOT / 'backend' / 'EMAIL_FIX_SUMMARY.md']
    for path in searchable:
        text = path.read_text(encoding='utf-8')
        for rel_path in deleted:
            assert Path(rel_path).name not in text


def test_role_helpers_preserve_existing_access_sets():
    # Single staff role — all legacy values kept in frozenset for DB backward compat
    assert UserRole.staff in STAFF_ROLES
    assert UserRole.cafe_owner in STAFF_ROLES
    assert UserRole.platform_admin in STAFF_ROLES
    # Old role values are still in STAFF_ROLES for backward compat with existing DB rows
    assert UserRole.waiter in STAFF_ROLES
    assert UserRole.kitchen_staff in STAFF_ROLES
    assert UserRole.cashier in STAFF_ROLES

    assert CAFE_MANAGER_ROLES == {UserRole.cafe_owner, UserRole.platform_admin}

    assert user_is_staff(user(UserRole.staff))
    assert user_is_staff(user(UserRole.waiter))   # legacy row support
    assert user_is_customer(user(UserRole.customer))
    assert user_is_platform_admin(user(UserRole.platform_admin))
    assert user_has_role(user(UserRole.staff), STAFF_ROLES)


def test_plan_feature_always_available():
    # All features are available on all plans — no gating
    for tier in ('trial', 'subscribed', 'starter', 'growth', 'business'):
        assert can_use_feature(tier, 'customer_theme')
        assert can_use_feature(tier, 'reports')
        assert can_use_feature(tier, 'loyalty')
        assert can_use_feature(tier, 'menu')


def test_customer_theme_schema_validated():
    assert normalize_customer_theme(None)['layout'] == 'hero-grid'
    assert CustomerTheme(primary='#ffffff').primary == '#FFFFFF'
    with pytest.raises(ValueError):
        CustomerTheme(primary='red')


@pytest.mark.asyncio
async def test_expired_plan_rejected_for_cafe_user_and_committed():
    expired_cafe = Cafe(
        id=UUID('00000000-0000-0000-0000-000000000001'),
        name='Expired',
        slug='expired',
        admin_login_token='expired-token',
        is_active=True,
        plan_tier='subscribed',
        plan_expires_at=utc_now() - timedelta(days=1),
    )
    db = DummyDb(expired_cafe)
    dep = require_plan_feature('reports')

    with pytest.raises(HTTPException) as exc:
        await dep(db=db, user=user(UserRole.cafe_owner))

    assert exc.value.status_code == 402
    assert exc.value.detail['code'] == 'PLAN_REQUIRED'
    assert expired_cafe.is_active is False
    assert db.committed is True


@pytest.mark.asyncio
async def test_platform_admin_exempt_from_expired_plan_check():
    expired_cafe = Cafe(
        id=UUID('00000000-0000-0000-0000-000000000002'),
        name='Expired',
        slug='expired-platform',
        admin_login_token='expired-platform-token',
        is_active=True,
        plan_tier='trial',
        plan_expires_at=utc_now() - timedelta(days=1),
    )
    db = DummyDb(expired_cafe)
    dep = require_plan_feature('reports')

    result = await dep(db=db, user=user(UserRole.platform_admin))

    assert result.role == UserRole.platform_admin
    assert expired_cafe.is_active is True
    assert db.committed is False
