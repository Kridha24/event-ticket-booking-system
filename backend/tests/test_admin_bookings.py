"""Tests for Admin-only global bookings feed (GET /api/bookings)."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_admin_can_list_all_bookings_and_user_is_forbidden(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "ADM-FEED",
            "name": "Admin Feed Show",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 500,
            "seats_available": 20,
        },
    ).json()

    client.post(f"/api/events/{ev['id']}/book", headers=uh, json={"tickets": 3})

    forbidden = client.get("/api/bookings", headers=uh)
    assert forbidden.status_code == 403

    res = client.get("/api/bookings", headers=ah)
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 1
    assert items[0]["tickets"] == 3
    assert items[0]["event"]["event_code"] == "ADM-FEED"
