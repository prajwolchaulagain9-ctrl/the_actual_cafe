from datetime import UTC, timedelta
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi import HTTPException

from app.core.security import (
    CAFE_MANAGER_ROLES,
    KITCHEN_ROLES,
    SERVICE_ROLES,
    STAFF_ROLES,
    require_plan_feature,
    user_has_role,
    user_is_customer,
    user_is_kitchen_staff,
    user_is_platform_admin,
    user_is_service_staff,
    user_is_staff,
    utc_now,
)
from app.models.domain import Cafe, UserRole
from app.schemas.cafes import CustomerTheme, normalize_customer_theme
from app.utils.plans import TIER_FEATURES, can_use_feature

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
    assert STAFF_ROLES == {
        UserRole.admin,
        UserRole.platform_admin,
        UserRole.cafe_owner,
        UserRole.branch_admin,
        UserRole.staff,
        UserRole.waiter,
        UserRole.kitchen_staff,
        UserRole.cashier,
    }
    assert SERVICE_ROLES == {
        UserRole.admin,
        UserRole.platform_admin,
        UserRole.cafe_owner,
        UserRole.waiter,
        UserRole.staff,
        UserRole.cashier,
    }
    assert KITCHEN_ROLES == {
        UserRole.admin,
        UserRole.platform_admin,
        UserRole.cafe_owner,
        UserRole.kitchen_staff,
        UserRole.staff,
    }
    assert CAFE_MANAGER_ROLES == {UserRole.admin, UserRole.platform_admin, UserRole.cafe_owner, UserRole.branch_admin}
    assert user_is_staff(user(UserRole.cashier))
    assert user_is_service_staff(user(UserRole.cashier))
    assert not user_is_kitchen_staff(user(UserRole.cashier))
    assert user_is_customer(user(UserRole.customer))
    assert user_is_platform_admin(user(UserRole.platform_admin))
    assert user_has_role(user(UserRole.waiter), SERVICE_ROLES)


def _frontend_tier_features() -> dict[str, set[str]]:
    source = (ROOT / 'frontend' / 'lib' / 'planFeatures.ts').read_text(encoding='utf-8')
    features: dict[str, set[str]] = {}
    for tier in ('starter', 'growth', 'business', 'trial'):
        marker = f"{tier}:"
        start = source.index(marker)
        open_bracket = source.index('[', start)
        close_bracket = source.index(']', open_bracket)
        raw = source[open_bracket + 1:close_bracket]
        features[tier] = {item.strip().strip("'") for item in raw.split(',') if item.strip()}
    return features


def test_frontend_backend_plan_feature_sets_match():
    assert _frontend_tier_features() == TIER_FEATURES


def test_customer_theme_contract_is_business_only_and_validated():
    assert can_use_feature('business', 'customer_theme')
    assert not can_use_feature('growth', 'customer_theme')
    assert not can_use_feature('trial', 'customer_theme')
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
        plan_tier='business',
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
        plan_tier='starter',
        plan_expires_at=utc_now() - timedelta(days=1),
    )
    db = DummyDb(expired_cafe)
    dep = require_plan_feature('reports')

    result = await dep(db=db, user=user(UserRole.platform_admin))

    assert result.role == UserRole.platform_admin
    assert expired_cafe.is_active is True
    assert db.committed is False