"""Tests for enriched Admin telemetry (GET /api/events/analytics) and user directory (GET /api/auth/users)."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_admin_telemetry_includes_users_discounts_cancellations_and_user_list(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()

    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "TEL-01",
            "name": "Telemetry Concert",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1000,
            "seats_available": 10,
        },
    ).json()

    client.post(
        "/api/promos",
        headers=ah,
        json={"code": "SAVE20", "discount_pct": 20, "max_uses": 10},
    )

    # Book 2 tickets with 20% promo -> gross 2000, paid 1600, discount 400
    client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 2, "promo_code": "SAVE20"},
    )
    # Book 1 ticket and cancel it -> cancelled_bookings_count=1, cancelled_revenue=1000
    to_cancel = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1},
    ).json()
    client.post(f"/api/bookings/{to_cancel['id']}/cancel", headers=uh)

    analytics = client.get("/api/events/analytics", headers=ah).json()
    assert analytics["total_users"] == 2
    assert analytics["total_admins"] == 1
    assert analytics["confirmed_bookings_count"] == 1
    assert analytics["cancelled_bookings_count"] == 1
    assert analytics["total_revenue"] == 1600.0
    assert analytics["total_discount_given"] == 400.0
    assert analytics["cancelled_revenue"] == 1000.0
    assert analytics["avg_order_value"] == 1600.0
    assert analytics["total_capacity"] == 10
    assert analytics["overall_occupancy_pct"] == 20.0

    # Regular user cannot access /api/auth/users
    assert client.get("/api/auth/users", headers=uh).status_code == 403
    users_res = client.get("/api/auth/users", headers=ah)
    assert users_res.status_code == 200
    assert len(users_res.json()) == 2
