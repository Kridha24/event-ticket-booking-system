from app.models import User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _get_auth_headers(role: str = "user") -> dict:
    db = TestingSessionLocal()
    email = f"{role}@example.com"
    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(
            name=f"Test {role}",
            email=email,
            password_hash=hash_password("Password123!"),
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    token = create_access_token({"sub": user.email, "role": user.role, "user_id": user.id})
    db.close()
    return {"Authorization": f"Bearer {token}"}


def test_admin_can_create_event(client):
    headers = _get_auth_headers("admin")
    res = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Coldplay Live Mumbai",
            "description": "Music of the Spheres World Tour",
            "venue": "DY Patil Stadium",
            "event_date": "2026-12-25T19:00:00",
            "total_seats": 100,
            "price": 2500.0,
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["title"] == "Coldplay Live Mumbai"
    assert data["available_seats"] == 100


def test_regular_user_cannot_create_event(client):
    headers = _get_auth_headers("user")
    res = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Unauthorized Event",
            "description": "Should fail",
            "venue": "Local Hall",
            "event_date": "2026-12-26T18:00:00",
            "total_seats": 50,
            "price": 500.0,
        },
    )
    assert res.status_code == 403


def test_list_events_public(client):
    headers = _get_auth_headers("admin")
    client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Tech Conference 2026",
            "description": "AI & Systems",
            "venue": "Bengaluru",
            "event_date": "2026-12-28T10:00:00",
            "total_seats": 200,
            "price": 999.0,
        },
    )
    res = client.get("/api/events")
    assert res.status_code == 200
    assert len(res.json()) == 1


def test_admin_can_delete_event(client):
    headers = _get_auth_headers("admin")
    create_res = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Temp Event",
            "description": "To be deleted",
            "venue": "Delhi",
            "event_date": "2026-12-30T15:00:00",
            "total_seats": 30,
            "price": 300.0,
        },
    )
    event_id = create_res.json()["id"]
    del_res = client.delete(f"/api/events/{event_id}", headers=headers)
    assert del_res.status_code == 204
