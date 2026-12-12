"""Tests for sold-out Waitlist joining, leaving, and auto-priority promotion on cancel."""

from datetime import datetime, timedelta, timezone
from tests.test_seat_holds import _second_user_headers
from tests.test_spec_contract import _admin_and_user_headers


def test_waitlist_join_and_auto_promote_on_cancellation(client):
    ah, u1 = _admin_and_user_headers()
    u2 = _second_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "WAIT-01",
            "name": "Waitlist Concert",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1000,
            "seats_available": 2,
        },
    ).json()

    # Cannot join waitlist while seats are available
    early = client.post(
        f"/api/events/{ev['id']}/waitlist", headers=u2, json={"tickets": 1}
    )
    assert early.status_code == 400

    # User 1 books all 2 seats -> event is now sold out
    booking = client.post(
        f"/api/events/{ev['id']}/book", headers=u1, json={"tickets": 2}
    ).json()

    # User 2 joins waitlist for 2 tickets
    wl = client.post(
        f"/api/events/{ev['id']}/waitlist", headers=u2, json={"tickets": 2}
    )
    assert wl.status_code == 201
    assert wl.json()["status"] == "WAITING"

    # User 1 cancels -> seats restore -> User 2 is auto-promoted to NOTIFIED
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=u1).status_code == 200
    my_wl = client.get("/api/waitlist/me", headers=u2).json()
    assert len(my_wl) == 1
    assert my_wl[0]["status"] == "NOTIFIED"

    # User 2 books -> waitlist entry transitions to CONVERTED
    assert client.post(f"/api/events/{ev['id']}/book", headers=u2, json={"tickets": 2}).status_code == 201
    my_wl_after = client.get("/api/waitlist/me", headers=u2).json()
    assert my_wl_after[0]["status"] == "CONVERTED"
