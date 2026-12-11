from datetime import datetime, timedelta, timezone
import uuid
import pytest
from app.models import User


def _create_user_and_headers(client, db_session, role: str = "user") -> dict[str, str]:
    unique = uuid.uuid4().hex[:8]
    email = f"{role}_{unique}@example.com"
    password = "Password123!"

    reg_res = client.post(
        "/api/auth/register",
        json={"name": f"Test {role.title()}", "email": email, "password": password},
    )
    assert reg_res.status_code in (200, 201), reg_res.text

    if role == "admin":
        user = db_session.query(User).filter(User.email == email).first()
        assert user is not None
        user.role = "admin"
        db_session.commit()

    login_res = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200, login_res.text
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(client, db_session) -> dict[str, str]:
    return _create_user_and_headers(client, db_session, role="admin")


@pytest.fixture
def user_headers(client, db_session) -> dict[str, str]:
    return _create_user_and_headers(client, db_session, role="user")


def _sample_event_payload(
    code_suffix: str | None = None,
    name: str = "Rock Symphony Night",
    venue: str = "Grand Arena",
    category: str = "concert",
    days_from_now: int = 10,
    ticket_price: float = 75.0,
    seats_available: int = 100,
) -> dict:
    suffix = code_suffix or uuid.uuid4().hex[:6].upper()
    event_dt = (datetime.now(timezone.utc) + timedelta(days=days_from_now)).isoformat()
    return {
        "event_code": f"EVT-{suffix}",
        "name": name,
        "venue": venue,
        "category": category,
        "date_time": event_dt,
        "ticket_price": ticket_price,
        "seats_available": seats_available,
    }


def test_create_event_rejects_duplicate_event_code(client, admin_headers):
    payload = _sample_event_payload(code_suffix="DUP001")
    first = client.post("/api/events", json=payload, headers=admin_headers)
    assert first.status_code in (200, 201)

    second = client.post("/api/events", json=payload, headers=admin_headers)
    assert second.status_code in (400, 409)


def test_create_event_rejects_negative_ticket_price(client, admin_headers):
    payload = _sample_event_payload(ticket_price=-10.0)
    res = client.post("/api/events", json=payload, headers=admin_headers)
    assert res.status_code in (400, 422)


def test_create_event_rejects_negative_seats_available(client, admin_headers):
    payload = _sample_event_payload(seats_available=-5)
    res = client.post("/api/events", json=payload, headers=admin_headers)
    assert res.status_code in (400, 422)


def test_admin_can_update_event_keeping_same_event_code(client, admin_headers):
    payload = _sample_event_payload(code_suffix="UPD001", name="Original Title", ticket_price=50.0)
    created = client.post("/api/events", json=payload, headers=admin_headers).json()
    event_id = created["id"]

    updated_payload = {
        **payload,
        "name": "Updated Title",
        "ticket_price": 65.0,
        "seats_available": 120,
    }
    res = client.put(f"/api/events/{event_id}", json=updated_payload, headers=admin_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["name"] == "Updated Title"
    assert body["ticket_price"] == 65.0
    assert body["seats_available"] == 120
    assert body["event_code"] == payload["event_code"]


def test_admin_update_rejects_duplicate_event_code_from_other_event(client, admin_headers):
    ev1 = client.post(
        "/api/events", json=_sample_event_payload(code_suffix="CODEA1"), headers=admin_headers
    ).json()
    ev2 = client.post(
        "/api/events", json=_sample_event_payload(code_suffix="CODEB2"), headers=admin_headers
    ).json()

    conflict_payload = {**ev2, "event_code": ev1["event_code"]}
    res = client.put(f"/api/events/{ev2['id']}", json=conflict_payload, headers=admin_headers)
    assert res.status_code in (400, 409)


def test_non_admin_cannot_update_event(client, admin_headers, user_headers):
    created = client.post(
        "/api/events", json=_sample_event_payload(code_suffix="RBACU1"), headers=admin_headers
    ).json()

    res = client.put(
        f"/api/events/{created['id']}",
        json={**created, "name": "Hacked Title"},
        headers=user_headers,
    )
    assert res.status_code == 403


def test_admin_can_add_seats_to_event(client, admin_headers):
    created = client.post(
        "/api/events", json=_sample_event_payload(seats_available=40), headers=admin_headers
    ).json()
    event_id = created["id"]

    res = client.post(
        f"/api/events/{event_id}/add-seats", json={"seats": 25}, headers=admin_headers
    )
    assert res.status_code == 200
    assert res.json()["seats_available"] == 65


@pytest.mark.parametrize("invalid_seats", [0, -10, 2.5, "ten", None])
def test_add_seats_rejects_non_positive_or_non_integer(client, admin_headers, invalid_seats):
    created = client.post(
        "/api/events", json=_sample_event_payload(seats_available=30), headers=admin_headers
    ).json()
    event_id = created["id"]

    res = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": invalid_seats},
        headers=admin_headers,
    )
    assert res.status_code in (400, 422)


def test_non_admin_cannot_add_seats(client, admin_headers, user_headers):
    created = client.post(
        "/api/events", json=_sample_event_payload(seats_available=30), headers=admin_headers
    ).json()

    res = client.post(
        f"/api/events/{created['id']}/add-seats", json={"seats": 10}, headers=user_headers
    )
    assert res.status_code == 403


def test_search_events_by_name_venue_category_price_and_date_range(client, admin_headers, user_headers):
    now = datetime.now(timezone.utc)
    tag = uuid.uuid4().hex[:5]

    e1 = client.post(
        "/api/events",
        json={
            "event_code": f"SRCH-{tag}-1",
            "name": f"Jazz Fusion {tag}",
            "venue": "Blue Note Hall",
            "category": "concert",
            "date_time": (now + timedelta(days=5)).isoformat(),
            "ticket_price": 45.0,
            "seats_available": 50,
        },
        headers=admin_headers,
    ).json()

    client.post(
        "/api/events",
        json={
            "event_code": f"SRCH-{tag}-2",
            "name": f"AI Summit {tag}",
            "venue": "Tech Convention Center",
            "category": "conference",
            "date_time": (now + timedelta(days=20)).isoformat(),
            "ticket_price": 250.0,
            "seats_available": 200,
        },
        headers=admin_headers,
    )

    start_date = (now + timedelta(days=2)).date().isoformat()
    end_date = (now + timedelta(days=10)).date().isoformat()

    res = client.get(
        "/api/events/search",
        params={
            "name": f"jazz fusion {tag}".lower(),
            "venue": "blue note",
            "category": "concert",
            "min_price": 30,
            "max_price": 60,
            "start_date": start_date,
            "end_date": end_date,
        },
        headers=user_headers,
    )
    assert res.status_code == 200
    results = res.json()
    assert len(results) == 1
    assert results[0]["id"] == e1["id"]
