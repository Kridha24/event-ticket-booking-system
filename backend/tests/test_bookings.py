from app.models import Event, User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _setup_user_and_event(seats: int = 10, price: float = 500.0):
    db = TestingSessionLocal()
    user = User(
        name="Mihir",
        email="buyer@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
    )
    event = Event(
        event_code="EVT-BOOK-1",
        name="Arijit Singh Live",
        venue="JLN Stadium",
        category="Concert",
        date_time="2026-12-29T19:00:00Z",
        ticket_price=price,
        seats_available=seats,
    )
    db.add_all([user, event])
    db.commit()
    db.refresh(user)
    db.refresh(event)
    token = create_access_token({"sub": user.email, "role": user.role, "user_id": user.id})
    headers = {"Authorization": f"Bearer {token}"}
    event_id = event.id
    db.close()
    return headers, event_id


def test_book_tickets_success_decrements_seats(client):
    headers, event_id = _setup_user_and_event(seats=10, price=500.0)
    res = client.post(
        "/api/bookings",
        headers=headers,
        json={"event_id": event_id, "tickets": 3},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["tickets"] == 3
    assert data["total_price"] == 1500.0
    assert data["status"] == "confirmed"

    events_res = client.get("/api/events", headers=headers)
    assert events_res.json()[0]["seats_available"] == 7


def test_overbooking_fails_with_400(client):
    headers, event_id = _setup_user_and_event(seats=2, price=500.0)
    res = client.post(
        "/api/bookings",
        headers=headers,
        json={"event_id": event_id, "tickets": 5},
    )
    assert res.status_code == 400


def test_get_my_bookings(client):
    headers, event_id = _setup_user_and_event(seats=10, price=400.0)
    client.post("/api/bookings", headers=headers, json={"event_id": event_id, "tickets": 2})

    res = client.get("/api/bookings/me", headers=headers)
    assert res.status_code == 200
    assert len(res.json()) == 1


def test_cancel_booking_restores_seats(client):
    headers, event_id = _setup_user_and_event(seats=10, price=400.0)
    book_res = client.post("/api/bookings", headers=headers, json={"event_id": event_id, "tickets": 4})
    booking_id = book_res.json()["id"]

    cancel_res = client.delete(f"/api/bookings/{booking_id}", headers=headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"

    events_res = client.get("/api/events", headers=headers)
    assert events_res.json()[0]["seats_available"] == 10
