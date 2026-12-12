"""Tests for live concurrency & operational telemetry feed in analytics."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_analytics_reports_live_holds_checkins_and_idempotent_replays(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "LIVE-01",
            "name": "Telemetry Live Show",
            "venue": "Delhi",
            "category": "Tech",
            "date_time": future_dt,
            "ticket_price": 500,
            "seats_available": 20,
        },
    ).json()

    # Create an active hold
    client.post(f"/api/events/{ev['id']}/hold", headers=uh, json={"tickets": 2})

    # Idempotent replay
    headers = {**uh, "Idempotency-Key": "telemetry-idem-1"}
    b1 = client.post(f"/api/events/{ev['id']}/book", headers=headers, json={"tickets": 1}).json()
    client.post(f"/api/events/{ev['id']}/book", headers=headers, json={"tickets": 1})

    # Check in
    client.post("/api/bookings/verify-pass", headers=ah, json={"token": b1["pass_signature"]})

    analytics = client.get("/api/events/analytics", headers=ah).json()
    assert analytics["checked_in_count"] >= 1
    assert analytics["telemetry"]["idempotent_replays"] >= 1
    assert analytics["telemetry"]["checkins_completed"] >= 1
    assert len(analytics["telemetry"]["recent_events"]) >= 2
