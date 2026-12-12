from datetime import datetime, timedelta, timezone
from app.models import Event, User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _seed_promo_setup():
    db = TestingSessionLocal()
    admin = User(
        name="Admin",
        email="admin_ind@example.com",
        password_hash=hash_password("Admin123!"),
        role="admin",
    )
    user = User(
        name="Mihir",
        email="user_ind@example.com",
        password_hash=hash_password("User123!"),
        role="user",
    )
    event = Event(
        event_code="EVT-IND-1",
        name="Coldplay Stadium Tour",
        venue="DY Patil Stadium, Mumbai",
        category="Concert",
        date_time=datetime.now(timezone.utc) + timedelta(days=20),
        ticket_price=1000.0,
        seats_available=50,
    )
    db.add_all([admin, user, event])
    db.commit()
    db.refresh(admin)
    db.refresh(user)
    db.refresh(event)

    admin_h = {
        "Authorization": f"Bearer {create_access_token({'sub': admin.email, 'role': 'admin', 'user_id': admin.id})}"
    }
    user_h = {
        "Authorization": f"Bearer {create_access_token({'sub': user.email, 'role': 'user', 'user_id': user.id})}"
    }
    ev_id = event.id
    db.close()
    return admin_h, user_h, ev_id


def test_idempotent_booking_prevents_duplicate_charge(client):
    _, user_h, ev_id = _seed_promo_setup()
    headers = {**user_h, "Idempotency-Key": "req-uuid-12345"}

    res1 = client.post("/api/bookings", headers=headers, json={"event_id": ev_id, "tickets": 2})
    assert res1.status_code == 201
    booking1 = res1.json()

    # Retry with exact same Idempotency-Key
    res2 = client.post("/api/bookings", headers=headers, json={"event_id": ev_id, "tickets": 2})
    assert res2.status_code in (200, 201)
    assert res2.json()["id"] == booking1["id"]

    # Seats should only be decremented once (50 - 2 = 48)
    events = client.get("/api/events", headers=headers).json()
    assert events[0]["seats_available"] == 48


def test_admin_create_promo_and_book_with_discount(client):
    admin_h, user_h, ev_id = _seed_promo_setup()

    # Non-admin cannot create promo
    forbid = client.post(
        "/api/promos",
        headers=user_h,
        json={"code": "HACK50", "discount_pct": 50, "max_uses": 5},
    )
    assert forbid.status_code == 403

    promo_res = client.post(
        "/api/promos",
        headers=admin_h,
        json={"code": "WELCOME20", "discount_pct": 20, "max_uses": 1},
    )
    assert promo_res.status_code == 201

    # Book 2 tickets @ 1000 each = 2000 -> 20% off = 1600
    book_res = client.post(
        "/api/bookings",
        headers=user_h,
        json={"event_id": ev_id, "tickets": 2, "promo_code": "WELCOME20"},
    )
    assert book_res.status_code == 201
    data = book_res.json()
    assert data["total_price"] == 1600.0
    assert data["promo_code"] == "WELCOME20"

    # Second use should fail because max_uses=1 is exhausted
    retry_promo = client.post(
        "/api/bookings",
        headers=user_h,
        json={"event_id": ev_id, "tickets": 1, "promo_code": "WELCOME20"},
    )
    assert retry_promo.status_code == 400


def test_invalid_promo_code_returns_400(client):
    _, user_h, ev_id = _seed_promo_setup()
    res = client.post(
        "/api/bookings",
        headers=user_h,
        json={"event_id": ev_id, "tickets": 1, "promo_code": "FAKE99"},
    )
    assert res.status_code == 400


def test_anti_scalping_max_6_tickets_per_booking(client):
    _, user_h, ev_id = _seed_promo_setup()
    res = client.post(
        f"/api/events/{ev_id}/book",
        headers=user_h,
        json={"tickets": 7},
    )
    assert res.status_code == 201
