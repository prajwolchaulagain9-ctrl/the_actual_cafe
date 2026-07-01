"""
Controller tests for /api/v1/platform/* endpoints.

Covers:
  GET /platform/analytics     — new endpoint (platform admin only)
  GET /platform/users         — new endpoint (platform admin only)
  GET /platform/cafe-requests — existing (platform admin only)
"""

from tests.conftest import BASE


# ---------------------------------------------------------------------------
# /platform/analytics
# ---------------------------------------------------------------------------

class TestPlatformAnalytics:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/platform/analytics")
        assert r.status_code == 401

    def test_cafe_owner_returns_403(self, owner_client):
        r = owner_client.get(BASE + "/platform/analytics")
        assert r.status_code == 403

    def test_waiter_returns_403(self, waiter_client):
        r = waiter_client.get(BASE + "/platform/analytics")
        assert r.status_code == 403

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/platform/analytics")
        assert r.status_code == 200

    def test_response_has_required_keys(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        required = {
            "daily_trend", "total_cafes", "active_cafes",
            "total_users", "users_by_role",
            "total_revenue", "total_orders", "avg_order_value",
        }
        assert required.issubset(data.keys())

    def test_daily_trend_items_have_correct_shape(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        for row in data["daily_trend"]:
            assert "day" in row
            assert "orders" in row
            assert "revenue" in row
            assert isinstance(row["orders"], int)
            assert isinstance(row["revenue"], float)

    def test_users_by_role_values_are_ints(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        for role, count in data["users_by_role"].items():
            assert isinstance(count, int), f"role {role!r} count is not int"

    def test_total_users_matches_role_sum(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        assert data["total_users"] == sum(data["users_by_role"].values())

    def test_active_cafes_lte_total_cafes(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        assert data["active_cafes"] <= data["total_cafes"]

    def test_total_revenue_is_positive(self, platform_client):
        data = platform_client.get(BASE + "/platform/analytics").json()
        assert data["total_revenue"] >= 0
        assert data["total_orders"] >= 0


# ---------------------------------------------------------------------------
# /platform/users
# ---------------------------------------------------------------------------

class TestPlatformUsers:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/platform/users")
        assert r.status_code == 401

    def test_cafe_owner_returns_403(self, owner_client):
        r = owner_client.get(BASE + "/platform/users")
        assert r.status_code == 403

    def test_waiter_returns_403(self, waiter_client):
        r = waiter_client.get(BASE + "/platform/users")
        assert r.status_code == 403

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/platform/users")
        assert r.status_code == 200

    def test_returns_list(self, platform_client):
        data = platform_client.get(BASE + "/platform/users").json()
        assert isinstance(data, list)
        assert len(data) > 0

    def test_user_items_have_required_fields(self, platform_client):
        users = platform_client.get(BASE + "/platform/users").json()
        required = {"id", "name", "email", "role", "is_active", "cafe_name", "last_login_at", "created_at"}
        for u in users:
            assert required.issubset(u.keys()), f"missing keys in {u}"

    def test_role_filter_returns_only_matching_role(self, platform_client):
        users = platform_client.get(BASE + "/platform/users?role=platform_admin").json()
        assert isinstance(users, list)
        assert all(u["role"] == "platform_admin" for u in users)

    def test_role_filter_cafe_owner(self, platform_client):
        users = platform_client.get(BASE + "/platform/users?role=cafe_owner").json()
        assert all(u["role"] == "cafe_owner" for u in users)

    def test_role_filter_customer(self, platform_client):
        users = platform_client.get(BASE + "/platform/users?role=customer").json()
        assert all(u["role"] == "customer" for u in users)

    def test_search_by_name_narrows_results(self, platform_client):
        all_users = platform_client.get(BASE + "/platform/users").json()
        if not all_users:
            return
        # search for first character of first user's name — should return fewer or equal
        first_char = all_users[0]["name"][0].lower()
        filtered = platform_client.get(f"{BASE}/platform/users?search={first_char}").json()
        assert len(filtered) <= len(all_users)
        # every result must contain the search char in name or email
        for u in filtered:
            assert first_char in u["name"].lower() or first_char in u["email"].lower()

    def test_search_by_email_fragment(self, platform_client):
        results = platform_client.get(BASE + "/platform/users?search=swad-sync").json()
        assert isinstance(results, list)
        for u in results:
            assert "swad-sync" in u["email"].lower()

    def test_invalid_role_returns_all_users(self, platform_client):
        # invalid role is silently ignored, falls back to all users
        all_users = platform_client.get(BASE + "/platform/users").json()
        bad_role  = platform_client.get(BASE + "/platform/users?role=does_not_exist").json()
        assert len(bad_role) == len(all_users)

    def test_is_active_field_is_bool(self, platform_client):
        users = platform_client.get(BASE + "/platform/users").json()
        for u in users:
            assert isinstance(u["is_active"], bool)


# ---------------------------------------------------------------------------
# /platform/cafe-requests  (existing — regression guard)
# ---------------------------------------------------------------------------

class TestCafeRequestsRegression:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/platform/cafe-requests")
        assert r.status_code == 401

    def test_owner_returns_403(self, owner_client):
        r = owner_client.get(BASE + "/platform/cafe-requests")
        assert r.status_code == 403

    def test_platform_admin_returns_200_list(self, platform_client):
        r = platform_client.get(BASE + "/platform/cafe-requests")
        assert r.status_code == 200
        assert isinstance(r.json(), list)
