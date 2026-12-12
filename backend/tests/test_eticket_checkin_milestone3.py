"""Milestone 3 TDD tests for RS256-signed QR E-Ticket pass & /api/tickets/verify check-in."""

from datetime import datetime, timedelta, timezone
from jose import jwt
from app.models import User
from app.security import ALGORITHM, RSA_PUBLIC_KEY_PEM, create_access_token, hash_password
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


def test_rs256_pass_retrieval_and_venue_checkin_verification(client):
    ah = _headers("m3_admin@example.com", "admin")
    org = _headers("m3_org@example.com", "organizer")
    u1 = _headers("m3_u1@example.com", "user")
    u2 = _headers("m3_u2@example.com", "user")

    ev_res = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "PASS-M3-01",
            "name": "RS256 Check-In Show",
            "venue": "NCPA, Mumbai",
            "category": "Theatre",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(),
            "ticket_price": 999.0,
            "seats_available": 10,
        },
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["id"]
    layout = client.get(f"/api/events/{ev_id}/seats").json()
    seat1 = f"{layout['zones'][0]['seat_prefix']}-A1"

    book = client.post(
        "/api/bookings",
        headers=u1,
        json={"event_id": ev_id, "tickets": 1, "seat_labels": [seat1]},
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Unauthenticated -> 401; non-owner -> 403
    assert client.get(f"/api/bookings/{booking_id}/pass").status_code == 401
    assert client.get(f"/api/bookings/{booking_id}/pass", headers=u2).status_code == 403

    # Owner gets RS256-signed E-Ticket pass
    pass_res = client.get(f"/api/bookings/{booking_id}/pass", headers=u1)
    assert pass_res.status_code == 200
    pass_body = pass_res.json()
    ticket_token = pass_body["ticket_token"]
    assert jwt.get_unverified_header(ticket_token)["alg"] == "RS256"
    decoded = jwt.decode(ticket_token, RSA_PUBLIC_KEY_PEM, algorithms=[ALGORITHM])
    assert decoded["booking_id"] == booking_id
    assert decoded["event_id"] == ev_id
    assert decoded["seat_labels"] == [seat1]

    # Regular user cannot verify tickets at the gate -> 403
    assert client.post("/api/tickets/verify", headers=u1, json={"token": ticket_token}).status_code == 403

    # Tampered token rejected -> 400
    assert client.post("/api/tickets/verify", headers=org, json={"token": ticket_token + "x"}).status_code == 400

    # Organizer checks in valid ticket -> 200
    verify_ok = client.post("/api/tickets/verify", headers=org, json={"token": ticket_token})
    assert verify_ok.status_code == 200
    assert verify_ok.json()["status"] == "VALID_CHECKED_IN"
    assert verify_ok.json()["checked_in_at"] is not None
    assert verify_ok.json()["seat_labels"] == [seat1]

    # Duplicate check-in rejected -> 409 Conflict
    dup = client.post("/api/tickets/verify", headers=ah, json={"token": ticket_token})
    assert dup.status_code == 409


def test_cancelled_booking_ticket_is_rejected_at_checkin(client):
    ah = _headers("m3_c_admin@example.com", "admin")
    u1 = _headers("m3_c_u1@example.com", "user")

    ev_id = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "PASS-M3-CANC",
            "name": "Cancelled Pass Show",
            "venue": "Delhi",
            "category": "Comedy",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=4)).isoformat(),
            "ticket_price": 499.0,
            "seats_available": 10,
        },
    ).json()["id"]

    b_id = client.post("/api/bookings", headers=u1, json={"event_id": ev_id, "tickets": 1}).json()["id"]
    ticket_token = client.get(f"/api/bookings/{b_id}/pass", headers=u1).json()["ticket_token"]

    assert client.post(f"/api/bookings/{b_id}/cancel", headers=u1).status_code == 200
    res = client.post("/api/tickets/verify", headers=ah, json={"token": ticket_token})
    assert res.status_code == 400
