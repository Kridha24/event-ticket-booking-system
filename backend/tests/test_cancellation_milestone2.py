"""Milestone 2 TDD tests for booking cancellation, cancelled_at, admin RBAC, and mixed-tier seat release."""

from datetime import datetime, timedelta, timezone
from app.models import User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _headers(email: str, role: str = "user") -> dict[str, str]:
    db = TestingSessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(name=email.split("@")[0], email=email, password_hash=hash_password("Pass123!"), role=role)
            db.add(user)
            db.commit()
            db.refresh(user)
        return {"Authorization": f"Bearer {create_access_token({'sub': user.email, 'role': user.role, 'user_id': user.id})}"}
    finally:
        db.close()


def test_cancellation_rbac_cancelled_at_and_mixed_tier_seat_release(client):
    ah = _headers("m2_admin@example.com", "admin")
    u1 = _headers("m2_u1@example.com", "user")
    u2 = _headers("m2_u2@example.com", "user")

    ev_res = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "CANCEL-M2-01",
            "name": "Mixed Tier Cancel Show",
            "venue": "PVR IMAX, Bengaluru",
            "category": "Cinema",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": 499.0,
            "seats_available": 8,
            "tiers": [
                {"name": "Recliner", "price": 1199.0, "seats_total": 4},
                {"name": "Classic", "price": 499.0, "seats_total": 4},
            ],
        },
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["id"]
    layout = client.get(f"/api/events/{ev_id}/seats").json()
    recliner_seat = f"{layout['zones'][0]['seat_prefix']}-A1"
    classic_seat = f"{layout['zones'][1]['seat_prefix']}-A1"

    # User 1 books mixed-tier seats
    book = client.post(
        "/api/bookings",
        headers=u1,
        json={"event_id": ev_id, "tickets": 2, "seat_labels": [recliner_seat, classic_seat]},
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Unauthenticated -> 401; non-owner regular user -> 403; non-existent -> 404
    assert client.post(f"/api/bookings/{booking_id}/cancel").status_code == 401
    assert client.post(f"/api/bookings/{booking_id}/cancel", headers=u2).status_code == 403
    assert client.post("/api/bookings/999999/cancel", headers=u1).status_code == 404

    # Admin can cancel the booking and populate cancelled_at + restore both tiers & seats
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=ah)
    assert cancel_res.status_code == 200
    body = cancel_res.json()
    assert body["status"] == "cancelled"
    assert body["cancelled_at"] is not None

    # Already-cancelled -> 400
    assert client.post(f"/api/bookings/{booking_id}/cancel", headers=u1).status_code == 400

    # Both tiers restored and seats released so User 2 can lock & book them
    after_layout = client.get(f"/api/events/{ev_id}/seats").json()
    assert after_layout["zones"][0]["seats_available"] == 4
    assert after_layout["zones"][1]["seats_available"] == 4
    assert recliner_seat not in after_layout["booked_seats"]
    assert classic_seat not in after_layout["booked_seats"]

    u2_book = client.post(
        "/api/bookings",
        headers=u2,
        json={"event_id": ev_id, "tickets": 2, "seat_labels": [recliner_seat, classic_seat]},
    )
    assert u2_book.status_code == 201
