"""Milestone 1 TDD tests for real-time seat locking (/seats/lock) and concurrency safety."""

from datetime import datetime, timedelta, timezone
from app.models import SeatHold, User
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


def _create_cinema_event(client, admin_headers: dict[str, str], code: str = "LOCK-M1") -> tuple[int, list[str]]:
    res = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": code,
            "name": "Milestone 1 Lock Screening",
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
    assert res.status_code == 201
    ev_id = res.json()["id"]
    layout = client.get(f"/api/events/{ev_id}/seats").json()
    prefix = layout["zones"][0]["seat_prefix"]
    return ev_id, [f"{prefix}-A1", f"{prefix}-A2", f"{prefix}-A3"]


def test_seat_lock_conflict_unlock_and_owner_checkout(client):
    ah = _headers("m1_admin@example.com", "admin")
    u1 = _headers("m1_u1@example.com", "user")
    u2 = _headers("m1_u2@example.com", "user")
    ev_id, seats = _create_cinema_event(client, ah, "LOCK-M1-A")

    # User 1 locks seat A1 for 300s
    lock_res = client.post(
        f"/api/events/{ev_id}/seats/lock",
        headers=u1,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[0]], "ttl_seconds": 300},
    )
    assert lock_res.status_code == 201
    body = lock_res.json()
    assert body["seat_labels"] == [seats[0]]
    assert body["locked_until"] is not None

    # User 2 cannot lock or book A1 -> 409 Conflict
    assert (
        client.post(
            f"/api/events/{ev_id}/seats/lock",
            headers=u2,
            json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[0]]},
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/bookings",
            headers=u2,
            json={"event_id": ev_id, "tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[0]]},
        ).status_code
        == 409
    )

    # User 1 manually unlocks A1 -> User 2 can now lock A1
    assert client.delete(f"/api/events/{ev_id}/seats/lock", headers=u1).status_code == 204
    assert (
        client.post(
            f"/api/events/{ev_id}/seats/lock",
            headers=u2,
            json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[0]]},
        ).status_code
        == 201
    )

    # Owner checkout consumes lock atomically
    assert (
        client.post(
            f"/api/events/{ev_id}/seats/lock",
            headers=u1,
            json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[2]]},
        ).status_code
        == 201
    )
    book_res = client.post(
        "/api/bookings",
        headers=u1,
        json={"event_id": ev_id, "tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[2]]},
    )
    assert book_res.status_code == 201
    assert book_res.json()["seat_labels"] == [seats[2]]
    seat_state = client.get(f"/api/events/{ev_id}/seats").json()
    assert seats[2] in seat_state["booked_seats"]
    assert seats[2] not in seat_state["held_seats"]


def test_expired_seat_lock_is_automatically_released(client):
    ah = _headers("m1_exp_admin@example.com", "admin")
    u1 = _headers("m1_exp_u1@example.com", "user")
    u2 = _headers("m1_exp_u2@example.com", "user")
    ev_id, seats = _create_cinema_event(client, ah, "LOCK-M1-EXP")

    lock_res = client.post(
        f"/api/events/{ev_id}/seats/lock",
        headers=u1,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[1]]},
    )
    assert lock_res.status_code == 201
    lock_id = lock_res.json()["id"]

    # Expire the lock in DB
    db = TestingSessionLocal()
    try:
        hold = db.query(SeatHold).filter(SeatHold.id == lock_id).first()
        hold.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
        db.commit()
    finally:
        db.close()

    # User 2 can now lock and book the previously locked seat
    u2_lock = client.post(
        f"/api/events/{ev_id}/seats/lock",
        headers=u2,
        json={"tickets": 1, "tier_name": "Recliner", "seat_labels": [seats[1]]},
    )
    assert u2_lock.status_code == 201
