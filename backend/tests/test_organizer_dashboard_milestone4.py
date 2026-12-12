"""Milestone 4 TDD tests for Organizer/Admin RBAC, event/promo CRUD, and analytics."""

from datetime import datetime, timedelta, timezone
from app.models import User
from app.security import create_access_token, hash_password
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


def test_organizer_can_manage_events_promos_and_analytics_while_user_gets_403(client):
    org = _headers("m4_org@example.com", "organizer")
    usr = _headers("m4_usr@example.com", "user")
    future_dt = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()

    payload = {
        "event_code": "ORG-M4-01",
        "name": "Organizer Live Summit",
        "venue": "BIEC, Bengaluru",
        "category": "Tech",
        "date_time": future_dt,
        "ticket_price": 1200.0,
        "seats_available": 50,
    }

    # Regular user blocked with 403
    assert client.post("/api/events", headers=usr, json=payload).status_code == 403
    assert client.get("/api/events/analytics", headers=usr).status_code == 403
    assert (
        client.post(
            "/api/promos",
            headers=usr,
            json={"code": "ORG20", "discount_pct": 20, "max_uses": 10},
        ).status_code
        == 403
    )

    # Organizer can create, update, add seats, and view analytics
    created = client.post("/api/events", headers=org, json=payload)
    assert created.status_code == 201
    ev_id = created.json()["id"]

    updated = client.put(
        f"/api/events/{ev_id}",
        headers=org,
        json={**payload, "name": "Organizer Live Summit v2"},
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Organizer Live Summit v2"

    added = client.post(f"/api/events/{ev_id}/add-seats", headers=org, json={"seats": 25})
    assert added.status_code == 200
    assert added.json()["seats_available"] == 75

    promo = client.post(
        "/api/promos",
        headers=org,
        json={"code": "ORG20", "discount_pct": 20, "max_uses": 10},
    )
    assert promo.status_code == 201

    analytics = client.get("/api/events/analytics", headers=org)
    assert analytics.status_code == 200
    assert analytics.json()["summary"]["total_events"] >= 1

    # Invalid negative price -> 422
    assert client.post("/api/events", headers=org, json={**payload, "event_code": "BAD-01", "ticket_price": -5}).status_code == 422

    # Organizer can delete event
    assert client.delete(f"/api/events/{ev_id}", headers=org).status_code == 204
