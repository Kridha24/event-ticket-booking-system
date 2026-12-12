from datetime import datetime, timedelta, timezone
from app.models import User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _admin_and_user_headers():
    db = TestingSessionLocal()
    try:
        admin = User(name="Spec Admin", email="specadmin@example.com", password_hash=hash_password("Pass123!"), role="admin")
        user = User(name="Spec User", email="specuser@example.com", password_hash=hash_password("Pass123!"), role="user")
        db.add_all([admin, user])
        db.commit()
        db.refresh(admin)
        db.refresh(user)
        ah = {"Authorization": f"Bearer {create_access_token({"sub": admin.email, "role": admin.role, "user_id": admin.id})}"}
        uh = {"Authorization": f"Bearer {create_access_token({"sub": user.email, "role": user.role, "user_id": user.id})}"}
        return ah, uh
    finally:
        db.close()


def test_events_public_browse_and_filter_past_events(client):
    assert client.get("/api/events").status_code == 200
    assert client.post("/api/events/1/book", json={"tickets": 1}).status_code == 401
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    past_dt = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()

    client.post("/api/events", headers=ah, json={
        "event_code": "FUT-01", "name": "Future Show", "venue": "Delhi",
        "category": "Concert", "date_time": future_dt, "ticket_price": 500, "seats_available": 50
    })
    client.post("/api/events", headers=ah, json={
        "event_code": "PAST-01", "name": "Past Show", "venue": "Delhi",
        "category": "Concert", "date_time": past_dt, "ticket_price": 500, "seats_available": 50
    })

    res = client.get("/api/events", headers=uh)
    assert res.status_code == 200
    codes = [e["event_code"] for e in res.json()]
    assert "FUT-01" in codes
    assert "PAST-01" not in codes


def test_spec_book_and_cancel_routes_with_more_than_six_tickets(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    ev_res = client.post("/api/events", headers=ah, json={
        "event_code": "SPEC-10", "name": "Mega Fest", "venue": "Mumbai",
        "category": "Concert", "date_time": future_dt, "ticket_price": 1000, "seats_available": 25
    })
    event_id = ev_res.json()["id"]

    book_res = client.post(f"/api/events/{event_id}/book", headers=uh, json={"tickets": 10})
    assert book_res.status_code == 201
    booking_id = book_res.json()["id"]
    assert book_res.json()["tickets"] == 10

    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=uh)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"
