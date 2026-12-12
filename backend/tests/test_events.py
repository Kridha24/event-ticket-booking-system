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
            "event_code": "EVT-001",
            "name": "Coldplay Live Mumbai",
            "venue": "DY Patil Stadium",
            "category": "Concert",
            "date_time": "2026-12-25T19:00:00Z",
            "ticket_price": 2500.0,
            "seats_available": 100,
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["name"] == "Coldplay Live Mumbai"
    assert data["seats_available"] == 100


def test_regular_user_cannot_create_event(client):
    headers = _get_auth_headers("user")
    res = client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "EVT-002",
            "name": "Unauthorized Event",
            "venue": "Local Hall",
            "category": "Meetup",
            "date_time": "2026-12-26T18:00:00Z",
            "ticket_price": 500.0,
            "seats_available": 50,
        },
    )
    assert res.status_code == 403


def test_list_events_and_search_allow_public_browse(client):
    res = client.get("/api/events")
    assert res.status_code == 200
    assert isinstance(res.json(), list)

    search_res = client.get("/api/events/search")
    assert search_res.status_code == 200
    assert isinstance(search_res.json(), list)

    promos_res = client.get("/api/promos/active")
    assert promos_res.status_code == 200
    assert isinstance(promos_res.json(), list)

    assert client.post("/api/events/1/book", json={"tickets": 1}).status_code == 401


def test_admin_can_delete_event(client):
    headers = _get_auth_headers("admin")
    create_res = client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "EVT-004",
            "name": "Temp Event",
            "venue": "Delhi",
            "category": "Workshop",
            "date_time": "2026-12-30T15:00:00Z",
            "ticket_price": 300.0,
            "seats_available": 30,
        },
    )
    event_id = create_res.json()["id"]
    del_res = client.delete(f"/api/events/{event_id}", headers=headers)
    assert del_res.status_code == 204
