from __future__ import annotations

import requests

from tests.conftest import BASE


def _json(session: requests.Session, method: str, path: str, **kwargs):
    headers = dict(kwargs.pop("headers", {}) or {})
    if method.upper() in {"POST", "PUT", "PATCH", "DELETE"}:
        csrf_token = session.cookies.get("csrf_token")
        if csrf_token and "X-CSRF-Token" not in headers:
            headers["X-CSRF-Token"] = csrf_token
    response = session.request(method, BASE + path, timeout=30, headers=headers or None, **kwargs)
    assert response.status_code < 500, response.text
    return response


def _first_table(owner_client: requests.Session) -> dict:
    data = _json(owner_client, "GET", "/tables").json()
    assert isinstance(data, list) and data, "seeded tables missing"
    return data[0]


def _first_menu_item(owner_client: requests.Session) -> dict:
    data = _json(owner_client, "GET", "/menu/items?available_only=true").json()
    assert isinstance(data, list) and data, "seeded menu items missing"
    return data[0]


def _customer_row(owner_client: requests.Session, customer_user_id: str) -> dict:
    rows = _json(owner_client, "GET", "/customers").json()
    match = next((row for row in rows if row.get("user_id") == customer_user_id), None)
    assert match is not None, f"customer row missing for user {customer_user_id}"
    return match


def _create_customer_order(customer_client: requests.Session, owner_client: requests.Session) -> tuple[dict, dict, dict]:
    table = _first_table(owner_client)
    item = _first_menu_item(owner_client)
    response = _json(
        customer_client,
        "POST",
        "/orders",
        json={
            "qr_token": table["qr_token"],
            "order_type": "dine_in",
            "items": [{"menu_item_id": item["id"], "quantity": 1}],
        },
    )
    assert response.status_code == 200, response.text
    return response.json(), table, item


def _complete_customer_order(customer_client, owner_client, waiter_client, kitchen_client) -> dict:
    order, _table, _item = _create_customer_order(customer_client, owner_client)
    order_id = order["id"]
    order_item_id = order["items"][0]["id"]

    preparing = _json(waiter_client, "PATCH", f"/orders/{order_id}/status", json={"status": "preparing"})
    assert preparing.status_code == 200, preparing.text

    kot = _json(kitchen_client, "GET", "/kot/active")
    assert kot.status_code == 200
    assert any(row["order_id"] == order_id for row in kot.json())

    item_update = _json(kitchen_client, "PATCH", f"/kot/items/{order_item_id}/status", json={"status": "ready"})
    assert item_update.status_code == 200, item_update.text

    ready = _json(kitchen_client, "PATCH", f"/orders/{order_id}/status", json={"status": "ready"})
    assert ready.status_code == 200, ready.text

    served = _json(waiter_client, "PATCH", f"/orders/{order_id}/status", json={"status": "served"})
    assert served.status_code == 200, served.text

    paid = _json(waiter_client, "PATCH", f"/orders/{order_id}/pay", json={"payment_method": "cash", "payment_status": "paid"})
    assert paid.status_code == 200, paid.text
    payload = paid.json()
    assert payload["status"] == "completed"
    assert payload["payment_status"] == "paid"
    return payload


class TestAuthContracts:
    def test_auth_me_requires_login(self, anon_client):
        response = _json(anon_client, "GET", "/auth/me")
        assert response.status_code == 401

    def test_invalid_login_returns_contract_error(self):
        session = requests.Session()
        response = session.post(
            BASE + "/auth/login",
            json={"email": "owner@swadlink.com", "password": "wrong-password"},
            timeout=15,
        )
        assert response.status_code in {401, 423}
        body = response.json()
        if response.status_code == 401:
            assert body["error"]["code"] == "INVALID_CREDENTIALS"

    def test_owner_auth_me_shape(self, owner_client):
        response = _json(owner_client, "GET", "/auth/me")
        assert response.status_code == 200
        data = response.json()["user"]
        assert data["email"] == "owner@swadlink.com"
        assert data["role"] == "cafe_owner"
        assert data["is_active"] is True


class TestQrAndOrderProtections:
    def test_qr_resolution_returns_table_and_customer_url(self, owner_client, anon_client):
        table = _first_table(owner_client)
        response = _json(anon_client, "GET", f"/qr/{table['qr_token']}")
        assert response.status_code == 200
        data = response.json()
        assert data["qr_token"] == table["qr_token"]
        assert str(data["table"]["id"]) == table["id"]
        assert "/customer/tables/" in data["customer_url"]

    def test_invalid_qr_returns_not_found_contract(self, anon_client):
        response = _json(anon_client, "GET", "/qr/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "INVALID_QR"

    def test_guest_order_requires_valid_qr_context(self, anon_client, owner_client):
        item = _first_menu_item(owner_client)
        response = _json(
            anon_client,
            "POST",
            "/orders",
            json={
                "guest_session_id": "guest-contract-session",
                "order_type": "takeaway",
                "items": [{"menu_item_id": item["id"], "quantity": 1}],
            },
        )
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "LOGIN_REQUIRED"


class TestOrderLoyaltyCrmStaffFlows:
    def test_completed_order_updates_loyalty_and_customer_crm(self, customer_client, owner_client, waiter_client, kitchen_client):
        order = _complete_customer_order(customer_client, owner_client, waiter_client, kitchen_client)
        customer_user_id = order["customer_user_id"]
        assert customer_user_id

        loyalty = _json(customer_client, "GET", "/loyalty/me")
        assert loyalty.status_code == 200
        loyalty_data = loyalty.json()
        assert loyalty_data["user_id"] == customer_user_id
        assert "balance" in loyalty_data

        preview = _json(customer_client, "POST", "/loyalty/redeem-preview", json={"order_total": "500.00", "points_requested": 10})
        assert preview.status_code == 200
        preview_data = preview.json()
        assert {"balance", "requested_points", "applied_points", "discount_amount", "can_redeem", "message"}.issubset(preview_data.keys())

        customer = _customer_row(owner_client, customer_user_id)
        crm = _json(owner_client, "GET", f"/customers/{customer['id']}/crm")
        assert crm.status_code == 200
        crm_data = crm.json()
        assert crm_data["customer"]["id"] == customer["id"]
        assert any(row["id"] == order["id"] for row in crm_data["recent_orders"])

        note = _json(owner_client, "PATCH", f"/customers/{customer['id']}/note", json={"note": "Prefers quieter patio tables."})
        assert note.status_code == 200
        assert note.json()["note"] == "Prefers quieter patio tables."

        charge = _json(owner_client, "POST", f"/customers/{customer['id']}/charge", json={"amount": "125.00", "description": "House account"})
        assert charge.status_code == 200
        assert float(charge.json()["customer"]["khata_balance"]) >= 125.0

        payment = _json(owner_client, "POST", f"/customers/{customer['id']}/payment", json={"amount": "25.00", "description": "Partial settle"})
        assert payment.status_code == 200
        assert len(payment.json()["khata_transactions"]) >= 2

    def test_staff_shift_summary_and_handoff_notes(self, waiter_client, customer_client):
        summary = _json(waiter_client, "GET", "/staff/shift-summary")
        assert summary.status_code == 200
        data = summary.json()
        assert {"today_orders", "completed_orders", "today_revenue", "average_ticket", "latest_orders", "notes"}.issubset(data.keys())

        note = _json(waiter_client, "POST", "/staff/handoff-notes", json={"note": "Espresso grinder cleaned before close."})
        assert note.status_code == 200
        assert any("Espresso grinder cleaned before close." in entry["note"] for entry in note.json()["notes"])

        forbidden = _json(customer_client, "GET", "/staff/shift-summary")
        assert forbidden.status_code in {401, 403}


class TestReportingAndObservability:
    def test_inventory_and_export_reports_contract(self, owner_client):
        consumption = _json(owner_client, "GET", "/reports/inventory-consumption")
        assert consumption.status_code == 200
        assert isinstance(consumption.json(), list)

        alerts = _json(owner_client, "GET", "/reports/restock-alerts")
        assert alerts.status_code == 200
        assert isinstance(alerts.json(), list)

        exported = _json(owner_client, "GET", "/reports/export?report=summary&format=csv")
        assert exported.status_code == 200
        export_data = exported.json()
        assert export_data["format"] == "csv"
        assert export_data["filename"].endswith(".csv")
        assert "content" in export_data

    def test_qr_scan_and_critical_audit_events_are_recorded(self, owner_client, customer_client, waiter_client, kitchen_client, platform_client):
        table = _first_table(owner_client)
        scan = _json(customer_client, "POST", "/scans/record", json={"qr_token": table["qr_token"], "table_id": table["id"], "session_id": "contract-scan-session"})
        assert scan.status_code == 200
        assert scan.json()["ok"] is True

        order = _complete_customer_order(customer_client, owner_client, waiter_client, kitchen_client)
        assert order["status"] == "completed"

        for action in ("qr.resolve_success", "qr.scan_recorded", "kot.item_status_updated", "order.payment_completed"):
            logs = _json(platform_client, "GET", f"/audit-logs?action={action}&limit=10")
            assert logs.status_code == 200
            assert any(entry["action"] == action for entry in logs.json()), f"missing audit log for {action}"
