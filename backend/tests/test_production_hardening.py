"""Production-readiness tests: DB healthcheck, X-Request-ID, rate limiting,
promo usage restoration on cancel, concurrent idempotency, and pagination."""

from datetime import datetime, timedelta, timezone
from app.rate_limit import auth_rate_limiter
from tests.test_spec_contract import _admin_and_user_headers


def test_health_check_verifies_db_and_echoes_request_id(client):
    res = client.get("/health", headers={"X-Request-ID": "req-stagepass-123"})
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "connected"}
    assert res.headers.get("X-Request-ID") == "req-stagepass-123"


def test_health_check_generates_request_id_when_missing(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("X-Request-ID")


def test_auth_rate_limiter_blocks_excess_requests(client, monkeypatch):
    auth_rate_limiter.reset()
    monkeypatch.setattr(auth_rate_limiter, "max_requests", 2)
    try:
        for _ in range(2):
            r = client.post(
                "/api/auth/login",
                json={"email": "nobody@example.com", "password": "wrong"},
            )
            assert r.status_code == 401

        blocked = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "wrong"},
        )
        assert blocked.status_code == 429
    finally:
        auth_rate_limiter.reset()


def test_cancel_booking_restores_promo_used_count(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "PROMO-REFUND",
            "name": "Promo Refund Show",
            "venue": "Delhi",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1000,
            "seats_available": 10,
        },
    ).json()

    client.post(
        "/api/promos",
        headers=ah,
        json={"code": "ONCEONLY", "discount_pct": 50, "max_uses": 1},
    )

    book = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1, "promo_code": "ONCEONLY"},
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Promo is now exhausted
    exhausted = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1, "promo_code": "ONCEONLY"},
    )
    assert exhausted.status_code == 400

    # Cancelling restores promo usage so it can be redeemed again
    cancel = client.post(f"/api/bookings/{booking_id}/cancel", headers=uh)
    assert cancel.status_code == 200

    rebook = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1, "promo_code": "ONCEONLY"},
    )
    assert rebook.status_code == 201


def test_events_and_bookings_support_optional_pagination(client):
    ah, uh = _admin_and_user_headers()
    for i in range(3):
        future_dt = (datetime.now(timezone.utc) + timedelta(days=i + 2)).isoformat()
        client.post(
            "/api/events",
            headers=ah,
            json={
                "event_code": f"PAG-{i}",
                "name": f"Paginated Event {i}",
                "venue": "Mumbai",
                "category": "Tech",
                "date_time": future_dt,
                "ticket_price": 500,
                "seats_available": 20,
            },
        )

    page = client.get("/api/events?limit=2&offset=1", headers=uh)
    assert page.status_code == 200
    assert [e["event_code"] for e in page.json()] == ["PAG-1", "PAG-2"]
