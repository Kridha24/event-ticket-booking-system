from app.models import Event, User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _setup_two_users_and_event(seats: int = 10, price: float = 500.0):
    db = TestingSessionLocal()
    user1 = User(
        name="Mihir",
        email="user1@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
    )
    user2 = User(
        name="Divyanshu",
        email="user2@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
    )
    event = Event(
        event_code="EVT-EDGE-1",
        name="Tech Conf 2026",
        venue="IIIT Delhi",
        category="Tech",
        date_time="2026-12-30T10:00:00Z",
        ticket_price=price,
        seats_available=seats,
    )
    db.add_all([user1, user2, event])
    db.commit()
    db.refresh(user1)
    db.refresh(user2)
    db.refresh(event)

    token1 = create_access_token({"sub": user1.email, "role": user1.role, "user_id": user1.id})
    token2 = create_access_token({"sub": user2.email, "role": user2.role, "user_id": user2.id})
    headers1 = {"Authorization": f"Bearer {token1}"}
    headers2 = {"Authorization": f"Bearer {token2}"}
    event_id = event.id
    db.close()
    return headers1, headers2, event_id


def test_book_tickets_unauthenticated_fails_with_401(client):
    _, _, event_id = _setup_two_users_and_event()
    res = client.post("/api/bookings", json={"event_id": event_id, "tickets": 1})
    assert res.status_code == 401


def test_book_tickets_nonexistent_event_fails_with_404(client):
    headers1, _, _ = _setup_two_users_and_event()
    res = client.post("/api/bookings", headers=headers1, json={"event_id": 9999, "tickets": 1})
    assert res.status_code == 404


def test_book_tickets_rejects_invalid_ticket_counts(client):
    headers1, _, event_id = _setup_two_users_and_event()
    for bad_val in [0, -3, 2.5, "two"]:
        res = client.post(
            "/api/bookings",
            headers=headers1,
            json={"event_id": event_id, "tickets": bad_val},
        )
        assert res.status_code == 422


def test_cancel_booking_twice_fails_with_400_and_does_not_double_restore_seats(client):
    headers1, _, event_id = _setup_two_users_and_event(seats=10)
    book_res = client.post("/api/bookings", headers=headers1, json={"event_id": event_id, "tickets": 4})
    booking_id = book_res.json()["id"]

    first_cancel = client.delete(f"/api/bookings/{booking_id}", headers=headers1)
    assert first_cancel.status_code == 200

    second_cancel = client.delete(f"/api/bookings/{booking_id}", headers=headers1)
    assert second_cancel.status_code == 400

    events_res = client.get("/api/events", headers=headers1)
    assert events_res.json()[0]["seats_available"] == 10


def test_user_cannot_cancel_another_users_booking(client):
    headers1, headers2, event_id = _setup_two_users_and_event(seats=10)
    book_res = client.post("/api/bookings", headers=headers1, json={"event_id": event_id, "tickets": 2})
    booking_id = book_res.json()["id"]

    res = client.delete(f"/api/bookings/{booking_id}", headers=headers2)
    assert res.status_code == 403


def test_cancel_nonexistent_booking_fails_with_404(client):
    headers1, _, _ = _setup_two_users_and_event()
    res = client.delete("/api/bookings/9999", headers=headers1)
    assert res.status_code == 404
