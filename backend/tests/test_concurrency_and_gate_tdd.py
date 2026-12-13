"""Strict TDD RED tests for concurrent seat locking (409 Conflict) and lock expiry release."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from app.main import app
from app.models import SeatHold
from tests.conftest import TestingSessionLocal


def _register_and_login(client: TestClient, email: str, role: str = "user") -> dict[str, str]:
    client.post(
        "/api/auth/register",
        json={"name": email.split("@")[0], "email": email, "password": "Password123!"},
    )
    if role != "user":
        from app.models import User

        db = TestingSessionLocal()
        try:
            u = db.query(User).filter(User.email == email).first()
            u.role = role
            db.commit()
        finally:
            db.close()
    res = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_concurrent_seat_lock_and_booking_allows_only_one_winner_409(client):
    admin_hdrs = _register_and_login(client, "conc_admin@stagepass.dev", "admin")
    user_a_hdrs = _register_and_login(client, "conc_a@stagepass.dev")
    user_b_hdrs = _register_and_login(client, "conc_b@stagepass.dev")

    ev = client.post(
        "/api/events",
        headers=admin_hdrs,
        json={
            "event_code": "CONC-409",
            "name": "Concurrency Arena Night",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": 1000.0,
            "seats_available": 10,
        },
    ).json()
    ev_id = ev["id"]

    # Fetch valid seat labels from /seats
    seats_res = client.get(f"/api/events/{ev_id}/seats").json()
    zone = seats_res["zones"][0]
    seat_1 = f"{zone['seat_prefix']}-{zone['rows'][0]}1"
    seat_2 = f"{zone['seat_prefix']}-{zone['rows'][0]}2"

    def lock_seat(hdrs, label):
        with TestClient(app) as c:
            return c.post(
                f"/api/events/{ev_id}/seats/lock",
                headers=hdrs,
                json={"tickets": 1, "seat_labels": [label]},
            ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(lock_seat, user_a_hdrs, seat_1)
        f2 = pool.submit(lock_seat, user_b_hdrs, seat_1)
        lock_statuses = sorted([f1.result(), f2.result()])

    assert lock_statuses == [201, 409]

    def book_seat(hdrs, label, key):
        with TestClient(app) as c:
            return c.post(
                f"/api/events/{ev_id}/book",
                headers={**hdrs, "Idempotency-Key": key},
                json={"tickets": 1, "seat_labels": [label]},
            ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        b1 = pool.submit(book_seat, user_a_hdrs, seat_2, "conc-key-a")
        b2 = pool.submit(book_seat, user_b_hdrs, seat_2, "conc-key-b")
        book_statuses = sorted([b1.result(), b2.result()])

    assert book_statuses == [201, 409]


def test_expired_seat_lock_automatically_releases_seat_for_other_user(client):
    admin_hdrs = _register_and_login(client, "exp_admin@stagepass.dev", "admin")
    user_a_hdrs = _register_and_login(client, "exp_a@stagepass.dev")
    user_b_hdrs = _register_and_login(client, "exp_b@stagepass.dev")

    ev = client.post(
        "/api/events",
        headers=admin_hdrs,
        json={
            "event_code": "EXP-409",
            "name": "Expiry Release Show",
            "venue": "Delhi",
            "category": "Comedy",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
            "ticket_price": 750.0,
            "seats_available": 10,
        },
    ).json()
    ev_id = ev["id"]
    zone = client.get(f"/api/events/{ev_id}/seats").json()["zones"][0]
    seat_label = f"{zone['seat_prefix']}-{zone['rows'][0]}1"

    r_lock = client.post(
        f"/api/events/{ev_id}/seats/lock",
        headers=user_a_hdrs,
        json={"tickets": 1, "seat_labels": [seat_label]},
    )
    assert r_lock.status_code == 201

    # Expire User A's lock in DB
    db = TestingSessionLocal()
    try:
        hold = db.query(SeatHold).filter(SeatHold.event_id == ev_id).first()
        hold.expires_at = datetime.now(timezone.utc) - timedelta(minutes=2)
        db.commit()
    finally:
        db.close()

    # User B can now lock and book the released seat
    r_b_lock = client.post(
        f"/api/events/{ev_id}/seats/lock",
        headers=user_b_hdrs,
        json={"tickets": 1, "seat_labels": [seat_label]},
    )
    assert r_b_lock.status_code == 201

    r_b_book = client.post(
        f"/api/events/{ev_id}/book",
        headers=user_b_hdrs,
        json={"tickets": 1, "seat_labels": [seat_label]},
    )
    assert r_b_book.status_code == 201
