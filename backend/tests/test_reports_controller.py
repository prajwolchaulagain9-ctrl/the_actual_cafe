"""
Controller tests for /api/v1/reports/* endpoints.

Focuses on:
  GET /reports/platform-summary  — bug fix: platform admin sees all-platform data
  GET /reports/daily-trend       — new endpoint
  GET /reports/review-stats      — new endpoint
  GET /reports/staff             — updated: now includes `name` field
  GET /reports/summary           — existing (regression guard)
  GET /reports/items             — existing (regression guard)
  GET /reports/hourly-heatmap    — existing (regression guard)
"""

from tests.conftest import BASE

FUTURE_WINDOW = {
    "date_from": "2100-01-01T00:00:00+00:00",
    "date_to": "2100-01-02T00:00:00+00:00",
}


# ---------------------------------------------------------------------------
# /reports/platform-summary   (bug-fix: platform admin cafe_id=None scoping)
# ---------------------------------------------------------------------------

class TestPlatformSummary:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/reports/platform-summary")
        assert r.status_code == 401

    def test_waiter_returns_403(self, waiter_client):
        r = waiter_client.get(BASE + "/reports/platform-summary")
        assert r.status_code == 403

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/reports/platform-summary")
        assert r.status_code == 200

    def test_platform_admin_sees_nonzero_revenue(self, platform_client):
        """
        Regression: before the fix, platform admins got zeros because
        the query filtered on cafe_id=NULL (no associated cafe).
        """
        data = platform_client.get(BASE + "/reports/platform-summary").json()
        assert float(data["total_revenue"]) > 0, (
            "platform-summary returns 0 revenue for platform_admin — "
            "the cafe_id scoping bug may have been re-introduced"
        )
        assert data["total_orders"] > 0

    def test_response_shape(self, platform_client):
        data = platform_client.get(BASE + "/reports/platform-summary").json()
        for key in ("total_revenue", "total_orders", "avg_order_value",
                    "paid_revenue", "customers", "reviews"):
            assert key in data, f"missing key: {key}"

    def test_cafe_owner_returns_200(self, owner_client):
        r = owner_client.get(BASE + "/reports/platform-summary")
        assert r.status_code == 200

    def test_cafe_owner_response_shape(self, owner_client):
        data = owner_client.get(BASE + "/reports/platform-summary").json()
        assert "total_revenue" in data
        assert "total_orders" in data

    def test_date_range_filter_accepted(self, platform_client):
        r = platform_client.get(
            BASE + "/reports/platform-summary"
            "?date_from=2026-01-01T00:00:00&date_to=2026-12-31T23:59:59"
        )
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# /reports/daily-trend   (new endpoint)
# ---------------------------------------------------------------------------

class TestDailyTrend:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/reports/daily-trend")
        assert r.status_code == 401

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/reports/daily-trend")
        assert r.status_code == 200

    def test_cafe_owner_returns_200(self, owner_client):
        r = owner_client.get(BASE + "/reports/daily-trend")
        assert r.status_code == 200

    def test_waiter_returns_200(self, waiter_client):
        r = waiter_client.get(BASE + "/reports/daily-trend")
        assert r.status_code == 200

    def test_returns_list(self, platform_client):
        data = platform_client.get(BASE + "/reports/daily-trend").json()
        assert isinstance(data, list)

    def test_each_row_has_day_orders_revenue(self, platform_client):
        rows = platform_client.get(BASE + "/reports/daily-trend").json()
        for row in rows:
            assert "day" in row,     f"missing 'day' in {row}"
            assert "orders" in row,  f"missing 'orders' in {row}"
            assert "revenue" in row, f"missing 'revenue' in {row}"

    def test_day_is_iso_date_string(self, platform_client):
        rows = platform_client.get(BASE + "/reports/daily-trend").json()
        import re
        for row in rows:
            assert re.match(r"\d{4}-\d{2}-\d{2}", row["day"]), (
                f"day {row['day']!r} is not YYYY-MM-DD"
            )

    def test_orders_is_int_revenue_is_float(self, platform_client):
        rows = platform_client.get(BASE + "/reports/daily-trend").json()
        for row in rows:
            assert isinstance(row["orders"], int)
            assert isinstance(row["revenue"], float)

    def test_custom_days_param(self, platform_client):
        r = platform_client.get(BASE + "/reports/daily-trend?days=7")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_days_clamped_to_max_365(self, platform_client):
        # oversized value should not error
        r = platform_client.get(BASE + "/reports/daily-trend?days=99999")
        assert r.status_code == 200

    def test_rows_ordered_ascending(self, platform_client):
        rows = platform_client.get(BASE + "/reports/daily-trend").json()
        days = [r["day"] for r in rows]
        assert days == sorted(days), "daily-trend rows are not in ascending date order"


# ---------------------------------------------------------------------------
# /reports/review-stats   (new endpoint)
# ---------------------------------------------------------------------------

class TestReviewStats:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/reports/review-stats")
        assert r.status_code == 401

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/reports/review-stats")
        assert r.status_code == 200

    def test_cafe_owner_returns_200(self, owner_client):
        r = owner_client.get(BASE + "/reports/review-stats")
        assert r.status_code == 200

    def test_response_has_required_keys(self, platform_client):
        data = platform_client.get(BASE + "/reports/review-stats").json()
        assert "distribution" in data
        assert "total" in data
        assert "avg_rating" in data

    def test_distribution_has_all_five_stars(self, platform_client):
        dist = platform_client.get(BASE + "/reports/review-stats").json()["distribution"]
        # keys come back as strings from JSON
        for star in ("1", "2", "3", "4", "5"):
            assert star in dist, f"missing star {star!r} in distribution"

    def test_distribution_values_are_non_negative(self, platform_client):
        dist = platform_client.get(BASE + "/reports/review-stats").json()["distribution"]
        for star, count in dist.items():
            assert count >= 0, f"star {star} has negative count {count}"

    def test_total_equals_sum_of_distribution(self, platform_client):
        data = platform_client.get(BASE + "/reports/review-stats").json()
        assert data["total"] == sum(data["distribution"].values())

    def test_avg_rating_in_valid_range(self, platform_client):
        data = platform_client.get(BASE + "/reports/review-stats").json()
        assert 0.0 <= data["avg_rating"] <= 5.0

    def test_avg_rating_zero_when_no_reviews(self, owner_client):
        data = owner_client.get(BASE + "/reports/review-stats").json()
        if data["total"] == 0:
            assert data["avg_rating"] == 0.0


# ---------------------------------------------------------------------------
# /reports/staff   (updated: now includes `name` field)
# ---------------------------------------------------------------------------

class TestStaffReport:

    def test_unauthenticated_returns_401(self, anon_client):
        r = anon_client.get(BASE + "/reports/staff")
        assert r.status_code == 401

    def test_platform_admin_returns_200(self, platform_client):
        r = platform_client.get(BASE + "/reports/staff")
        assert r.status_code == 200

    def test_cafe_owner_returns_200(self, owner_client):
        r = owner_client.get(BASE + "/reports/staff")
        assert r.status_code == 200

    def test_returns_list(self, platform_client):
        data = platform_client.get(BASE + "/reports/staff").json()
        assert isinstance(data, list)

    def test_items_include_name_field(self, platform_client):
        """Regression: name field was added in this change."""
        rows = platform_client.get(BASE + "/reports/staff").json()
        for row in rows:
            assert "name" in row, f"'name' key missing from staff row: {row}"

    def test_items_have_all_required_fields(self, platform_client):
        rows = platform_client.get(BASE + "/reports/staff").json()
        for row in rows:
            for key in ("waiter_id", "name", "orders", "total"):
                assert key in row, f"key {key!r} missing from {row}"

    def test_orders_is_int(self, platform_client):
        rows = platform_client.get(BASE + "/reports/staff").json()
        for row in rows:
            assert isinstance(row["orders"], int)

    def test_total_is_float_or_int(self, platform_client):
        rows = platform_client.get(BASE + "/reports/staff").json()
        for row in rows:
            assert isinstance(row["total"], (int, float))


# ---------------------------------------------------------------------------
# Existing report endpoints — regression guard
# ---------------------------------------------------------------------------

class TestExistingReportsRegression:

    def test_summary_returns_200(self, owner_client):
        r = owner_client.get(BASE + "/reports/summary")
        assert r.status_code == 200
        data = r.json()
        assert "revenue" in data
        assert "orders" in data
        assert "avg_order_value" in data

    def test_items_returns_list(self, owner_client):
        r = owner_client.get(BASE + "/reports/items")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_items_include_named_fields(self, owner_client):
        rows = owner_client.get(BASE + "/reports/items").json()
        for row in rows:
            assert "name_en" in row, f"missing name_en in {row}"
            assert "name_ne" in row, f"missing name_ne in {row}"

    def test_payments_returns_list(self, owner_client):
        r = owner_client.get(BASE + "/reports/payments")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_hourly_heatmap_returns_list(self, owner_client):
        r = owner_client.get(BASE + "/reports/hourly-heatmap")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        for row in data:
            assert "hour" in row
            assert "orders" in row
            assert 0 <= row["hour"] <= 23

    def test_customer_returns_403_on_staff_endpoint(self, anon_client):
        """Customers must not reach any /reports endpoint."""
        r = anon_client.get(BASE + "/reports/summary")
        assert r.status_code in (401, 403)


# ---------------------------------------------------------------------------
# Filtered report endpoints — date-range regression coverage
# ---------------------------------------------------------------------------

class TestFilteredReports:

    def test_summary_future_window_returns_zeroes(self, owner_client):
        data = owner_client.get(BASE + "/reports/summary", params=FUTURE_WINDOW).json()
        assert float(data["revenue"]) == 0.0
        assert data["orders"] == 0
        assert float(data["avg_order_value"]) == 0.0

    def test_payments_future_window_returns_empty_list(self, owner_client):
        data = owner_client.get(BASE + "/reports/payments", params=FUTURE_WINDOW).json()
        assert data == []

    def test_items_future_window_returns_empty_list(self, owner_client):
        data = owner_client.get(BASE + "/reports/items", params=FUTURE_WINDOW).json()
        assert data == []

    def test_staff_future_window_returns_empty_list(self, owner_client):
        data = owner_client.get(BASE + "/reports/staff", params=FUTURE_WINDOW).json()
        assert data == []

    def test_hourly_heatmap_future_window_returns_empty_list(self, owner_client):
        data = owner_client.get(BASE + "/reports/hourly-heatmap", params=FUTURE_WINDOW).json()
        assert data == []

    def test_daily_trend_future_window_returns_empty_list(self, owner_client):
        data = owner_client.get(BASE + "/reports/daily-trend", params=FUTURE_WINDOW).json()
        assert data == []

    def test_review_stats_future_window_returns_zero_distribution(self, owner_client):
        data = owner_client.get(BASE + "/reports/review-stats", params=FUTURE_WINDOW).json()
        assert data["total"] == 0
        assert data["avg_rating"] == 0.0
        assert all(count == 0 for count in data["distribution"].values())
