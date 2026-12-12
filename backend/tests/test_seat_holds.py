"""Tests for temporary 5-minute checkout seat holds."""

from datetime import datetime, timedelta, timezone
from app.models import User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal
from tests.test_spec_contract import _admin_and_user_headers


def _second_user_headers():
    db = TestingSessionLocal()
    try:
        u2 = User(name="Buyer Two", email="buyer2@example.com", password_hash=hash_password("Pass123!"), role="user")
        db.add(u2)
        db.commit()
        db.refresh(u2)
        return {"Authorization": f"Bearer {create_access_token({'sub': u2.email, 'role': u2.role, 'user_id': u2.id})}"}
    finally:
        db.close()


def test_seat_hold_blocks_other_user_until_booked_or_released(client):
    ah, u1 = _admin_and_user_headers()
    u2 = _second_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "HOLD-01",
            "name": "Limited Hold Show",
            "venue": "Delhi",
            "category": "Tech",
            "date_time": future_dt,
            "ticket_price": 500,
            "seats_available": 5,
        },
    ).json()

    # User 1 holds 4 of 5 seats
    hold_res = client.post(
        f"/api/events/{ev['id']}/hold", headers=u1, json={"tickets": 4}
    )
    assert hold_res.status_code == 201
    assert hold_res.json()["quantity"] == 4

    # User 2 tries to book 2 seats -> blocked because only 1 unheld seat remains
    blocked = client.post(f"/api/events/{ev['id']}/book", headers=u2, json={"tickets": 2})
    assert blocked.status_code == 400

    # User 1 books their 4 held seats seamlessly without double-counting
    booked = client.post(f"/api/events/{ev['id']}/book", headers=u1, json={"tickets": 4})
    assert booked.status_code == 201

    # Remaining 1 seat can be booked by User 2
    u2_book = client.post(f"/api/events/{ev['id']}/book", headers=u2, json={"tickets": 1})
    assert u2_book.status_code == 201


def test_release_seat_hold_frees_seats_immediately(client):
    ah, u1 = _admin_and_user_headers()
    u2 = _second_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "HOLD-02",
            "name": "Release Hold Show",
            "venue": "Delhi",
            "category": "Tech",
            "date_time": future_dt,
            "ticket_price": 500,
            "seats_available": 3,
        },
    ).json()

    client.post(f"/api/events/{ev['id']}/hold", headers=u1, json={"tickets": 3})
    assert client.post(f"/api/events/{ev['id']}/book", headers=u2, json={"tickets": 2}).status_code == 400

    # Release hold -> User 2 can book immediately
    assert client.delete(f"/api/events/{ev['id']}/hold", headers=u1).status_code == 204
    assert client.post(f"/api/events/{ev['id']}/book", headers=u2, json={"tickets": 2}).status_code == 201
