"""Tests for HMAC-signed QR pass generation and Admin gate check-in scanner."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_signed_pass_checkin_prevents_double_entry_and_rejects_tampered_or_cancelled(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "GATE-01",
            "name": "Gate Scan Concert",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1200,
            "seats_available": 20,
        },
    ).json()

    booking = client.post(
        f"/api/events/{ev['id']}/book", headers=uh, json={"tickets": 2}
    ).json()
    signed_token = booking["pass_signature"]
    assert signed_token and signed_token.startswith(f"SP-{booking['id']}-")

    # Non-admin cannot verify passes
    assert client.post("/api/bookings/verify-pass", headers=uh, json={"token": signed_token}).status_code == 403

    # First scan succeeds
    first_scan = client.post(
        "/api/bookings/verify-pass", headers=ah, json={"token": signed_token}
    )
    assert first_scan.status_code == 200
    assert first_scan.json()["status"] == "VALID_CHECKED_IN"
    assert first_scan.json()["tickets"] == 2
    assert first_scan.json()["checked_in_at"] is not None

    # Second scan is blocked as ALREADY_CHECKED_IN
    second_scan = client.post(
        "/api/bookings/verify-pass", headers=ah, json={"token": signed_token}
    )
    assert second_scan.status_code == 200
    assert second_scan.json()["status"] == "ALREADY_CHECKED_IN"

    # Tampered signature is rejected as INVALID
    tampered = f"SP-{booking['id']}-0000000000000000"
    bad_scan = client.post("/api/bookings/verify-pass", headers=ah, json={"token": tampered})
    assert bad_scan.status_code == 200
    assert bad_scan.json()["status"] == "INVALID"

    # Cancelled booking is rejected as CANCELLED
    b2 = client.post(
        f"/api/events/{ev['id']}/book", headers=uh, json={"tickets": 1}
    ).json()
    client.post(f"/api/bookings/{b2['id']}/cancel", headers=uh)
    cancelled_scan = client.post(
        "/api/bookings/verify-pass", headers=ah, json={"token": b2["pass_signature"]}
    )
    assert cancelled_scan.status_code == 200
    assert cancelled_scan.json()["status"] == "CANCELLED"
