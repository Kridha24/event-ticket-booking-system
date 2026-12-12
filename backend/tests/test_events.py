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


def test_multi_vertical_categories_search_and_tier_booking(client):
    ah = _get_auth_headers("admin")
    uh = _get_auth_headers("user")

    cinema = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "CIN-IMAX-01",
            "name": "Interstellar IMAX 70mm",
            "venue": "PVR IMAX, Bengaluru",
            "category": "Cinema",
            "date_time": "2026-12-29T18:00:00Z",
            "ticket_price": 499.0,
            "seats_available": 30,
            "tiers": [
                {"name": "Recliner VIP", "price": 1199.0, "seats_total": 10},
                {"name": "Classic", "price": 499.0, "seats_total": 20},
            ],
        },
    )
    assert cinema.status_code == 201
    cinema_id = cinema.json()["id"]

    dining = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "DIN-SKY-01",
            "name": "Skyline Rooftop Tasting",
            "venue": "Aer, Mumbai",
            "category": "Dining",
            "date_time": "2026-12-30T20:00:00Z",
            "ticket_price": 2499.0,
            "seats_available": 12,
        },
    )
    assert dining.status_code == 201

    search_cinema = client.get("/api/events/search", params={"category": "Cinema"})
    assert search_cinema.status_code == 200
    assert any(e["event_code"] == "CIN-IMAX-01" for e in search_cinema.json())

    search_dining = client.get("/api/events/search", params={"category": "Dining"})
    assert search_dining.status_code == 200
    assert any(e["event_code"] == "DIN-SKY-01" for e in search_dining.json())

    book_res = client.post(
        f"/api/events/{cinema_id}/book",
        headers=uh,
        json={"tickets": 2, "tier_name": "Recliner VIP"},
    )
    assert book_res.status_code == 201
    assert book_res.json()["tier_name"] == "Recliner VIP"
    assert float(book_res.json()["total_price"]) == 2398.0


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


def test_cors_preflight_allows_vercel_production_and_preview_origins(client):
    for origin in ("https://stagepass-ashen.vercel.app", "https://stagepass-git-main.vercel.app"):
        res = client.options(
            "/api/events",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("access-control-allow-origin") == origin

    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"
