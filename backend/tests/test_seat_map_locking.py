"""Tests for GET /api/events/{id}/seats, seat-level 409 conflicts, and seat release on cancel."""

from datetime import datetime, timedelta, timezone
from app.models import User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _auth_headers(email: str, role: str = "user") -> dict[str, str]:
    db = TestingSessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(name=email.split("@")[0], email=email, password_hash=hash_password("Pass123!"), role=role)
            db.add(user)
            db.commit()
            db.refresh(user)
        token = create_access_token({"sub": user.email, "role": user.role, "user_id": user.id})
        return {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_seat_layout_409_conflict_and_cancel_release(client):
    ah = _auth_headers("seat_admin@example.com", "admin")
    u1 = _auth_headers("seat_u1@example.com", "user")
    u2 = _auth_headers("seat_u2@example.com", "user")

    ev_res = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "SEAT-MAP-01",
            "name": "IMAX Seat Test",
            "venue": "PVR IMAX, Bengaluru",
            "category": "Cinema",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": 499.0,
            "seats_available": 16,
            "tiers": [
                {"name": "Recliner", "price": 1199.0, "seats_total": 8},
                {"name": "Classic", "price": 499.0, "seats_total": 8},
            ],
        },
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["id"]

    # Public seat layout endpoint
    seats_res = client.get(f"/api/events/{ev_id}/seats")
    assert seats_res.status_code == 200
    layout = seats_res.json()
    assert layout["layout_type"] == "cinema"
    assert len(layout["zones"]) == 2
    first_seat = f"{layout['zones'][0]['seat_prefix']}-A1"

    # User 1 holds RECLINER-A1
    hold_res = client.post(
        f"/api/events/{ev_id}/hold",
        headers=u1,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [first_seat]},
    )
    assert hold_res.status_code == 201
    assert hold_res.json()["seat_labels"] == [first_seat]

    # User 2 tries to hold or book the same seat -> 409 Conflict
    conflict_hold = client.post(
        f"/api/events/{ev_id}/hold",
        headers=u2,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [first_seat]},
    )
    assert conflict_hold.status_code == 409

    conflict_book = client.post(
        f"/api/events/{ev_id}/book",
        headers=u2,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [first_seat]},
    )
    assert conflict_book.status_code == 409

    # User 1 books their held seat cleanly
    book_res = client.post(
        f"/api/events/{ev_id}/book",
        headers=u1,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [first_seat]},
    )
    assert book_res.status_code == 201
    booking_id = book_res.json()["id"]
    assert book_res.json()["seat_labels"] == [first_seat]

    # Seat appears in booked_seats
    assert first_seat in client.get(f"/api/events/{ev_id}/seats").json()["booked_seats"]

    # Cancelling releases the seat so User 2 can book it
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=u1)
    assert cancel_res.status_code == 200
    assert first_seat not in client.get(f"/api/events/{ev_id}/seats").json()["booked_seats"]

    u2_book = client.post(
        f"/api/events/{ev_id}/book",
        headers=u2,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [first_seat]},
    )
    assert u2_book.status_code == 201
    assert u2_book.json()["seat_labels"] == [first_seat]
