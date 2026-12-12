"""Tests for Admin promo toggle (PATCH) and deletion (DELETE)."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_admin_can_toggle_and_delete_promo_code(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "PRM-01",
            "name": "Promo Toggle Show",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 1000,
            "seats_available": 20,
        },
    ).json()

    promo = client.post(
        "/api/promos",
        headers=ah,
        json={"code": "FLASH10", "discount_pct": 10, "max_uses": 10},
    ).json()
    assert promo["is_active"] is True

    # Non-admin cannot toggle or delete
    assert client.patch(f"/api/promos/{promo['id']}", headers=uh, json={"is_active": False}).status_code == 403
    assert client.delete(f"/api/promos/{promo['id']}", headers=uh).status_code == 403

    # Deactivate promo -> booking rejects it
    toggled = client.patch(
        f"/api/promos/{promo['id']}", headers=ah, json={"is_active": False}
    )
    assert toggled.status_code == 200
    assert toggled.json()["is_active"] is False

    rejected = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 1, "promo_code": "FLASH10"},
    )
    assert rejected.status_code == 400
    assert "inactive" in rejected.json()["detail"].lower()

    # Delete promo
    deleted = client.delete(f"/api/promos/{promo['id']}", headers=ah)
    assert deleted.status_code == 204
