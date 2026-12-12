"""Tests for interactive Event Ticket Tiers (VIP / Gold / General)."""

from datetime import datetime, timedelta, timezone
from tests.test_spec_contract import _admin_and_user_headers


def test_tiered_event_booking_pricing_and_seat_restoration(client):
    ah, uh = _admin_and_user_headers()
    future_dt = (datetime.now(timezone.utc) + timedelta(days=6)).isoformat()

    ev_res = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "TIER-01",
            "name": "Tiered Arena Show",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": future_dt,
            "ticket_price": 0,
            "seats_available": 0,
            "tiers": [
                {"name": "VIP", "price": 5000, "seats_total": 5},
                {"name": "Gold", "price": 2500, "seats_total": 10},
                {"name": "General", "price": 1000, "seats_total": 20},
            ],
        },
    )
    assert ev_res.status_code == 201
    ev = ev_res.json()
    assert ev["seats_available"] == 35
    assert ev["ticket_price"] == 1000.0
    assert len(ev["tiers"]) == 3

    # Book 2 VIP tickets -> 10,000 total
    book_res = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 2, "tier_name": "VIP"},
    )
    assert book_res.status_code == 201
    b = book_res.json()
    assert b["tier_name"] == "VIP"
    assert b["total_price"] == 10000.0

    # Verify VIP seats went 5 -> 3 and event total 35 -> 33
    events_list = client.get("/api/events", headers=uh).json()
    updated_ev = next(item for item in events_list if item["id"] == ev["id"])
    assert updated_ev["seats_available"] == 33
    vip_tier = next(t for t in updated_ev["tiers"] if t["name"] == "VIP")
    assert vip_tier["seats_available"] == 3

    # Exceeding VIP tier capacity fails even though General has seats
    over_vip = client.post(
        f"/api/events/{ev['id']}/book",
        headers=uh,
        json={"tickets": 4, "tier_name": "VIP"},
    )
    assert over_vip.status_code == 400

    # Cancelling restores both VIP tier seats (3 -> 5) and overall seats (33 -> 35)
    cancel_res = client.post(f"/api/bookings/{b['id']}/cancel", headers=uh)
    assert cancel_res.status_code == 200
    after_cancel = next(
        item for item in client.get("/api/events", headers=uh).json() if item["id"] == ev["id"]
    )
    assert after_cancel["seats_available"] == 35
    assert next(t for t in after_cancel["tiers"] if t["name"] == "VIP")["seats_available"] == 5
