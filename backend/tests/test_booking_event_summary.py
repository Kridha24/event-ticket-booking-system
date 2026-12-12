"""Bookings must carry a summary of their event so clients can render
"My Bookings" (name, venue, start time) without depending on the
filtered upcoming-events list."""

from datetime import datetime, timedelta, timezone

from tests.test_spec_contract import _admin_and_user_headers


def _create_event(client, admin_headers, code="SUM-01"):
    future_dt = (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()
    res = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": code,
            "name": "Summary Fest",
            "venue": "Pune Arena",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 300,
            "seats_available": 20,
        },
    )
    assert res.status_code == 201
    return res.json()


def test_booking_response_includes_event_summary(client):
    admin_headers, user_headers = _admin_and_user_headers()
    event = _create_event(client, admin_headers)

    book_res = client.post(
        f"/api/events/{event['id']}/book", headers=user_headers, json={"tickets": 2}
    )
    assert book_res.status_code == 201
    summary = book_res.json()["event"]
    assert summary["id"] == event["id"]
    assert summary["name"] == "Summary Fest"
    assert summary["venue"] == "Pune Arena"
    assert summary["event_code"] == "SUM-01"
    assert "date_time" in summary


def test_my_bookings_include_event_summary(client):
    admin_headers, user_headers = _admin_and_user_headers()
    event = _create_event(client, admin_headers, code="SUM-02")
    client.post(f"/api/events/{event['id']}/book", headers=user_headers, json={"tickets": 1})

    res = client.get("/api/bookings/me", headers=user_headers)
    assert res.status_code == 200
    bookings = res.json()
    assert len(bookings) == 1
    assert bookings[0]["event"]["name"] == "Summary Fest"
    assert bookings[0]["event"]["venue"] == "Pune Arena"
