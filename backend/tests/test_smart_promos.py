"""Tests for Smart Promo Rule Engine (min_tickets, expires_at, and /api/promos/active)."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_smart_promo_rules_min_tickets_and_expiry(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "SMART-01",
            "name": "Smart Promo Concert",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1000,
            "seats_available": 20,
        },
    ).json()

    # Create GROUP25 requiring min 3 tickets
    client.post(
        "/api/promos",
        headers=ah,
        json={
            "code": "GROUP25",
            "discount_pct": 25,
            "max_uses": 10,
            "min_tickets": 3,
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=2)).isoformat(),
        },
    )
    # Create already-expired promo
    client.post(
        "/api/promos",
        headers=ah,
        json={
            "code": "OLD10",
            "discount_pct": 10,
            "max_uses": 10,
            "min_tickets": 1,
            "expires_at": (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat(),
        },
    )

    # /api/promos/active lists GROUP25 but excludes OLD10
    active = client.get("/api/promos/active", headers=uh).json()
    codes = [p["code"] for p in active]
    assert "GROUP25" in codes
    assert "OLD10" not in codes

    # Booking 2 tickets with GROUP25 fails min_tickets rule
    fail_min = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 2, "promo_code": "GROUP25"},
    )
    assert fail_min.status_code == 400
    assert "at least 3" in fail_min.json()["detail"]

    # Booking with OLD10 fails expiry rule
    fail_exp = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1, "promo_code": "OLD10"},
    )
    assert fail_exp.status_code == 400
    assert "expired" in fail_exp.json()["detail"].lower()

    # Booking 3 tickets with GROUP25 succeeds (3000 - 25% = 2250)
    ok = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 3, "promo_code": "GROUP25"},
    )
    assert ok.status_code == 201
    assert ok.json()["total_price"] == 2250.0
