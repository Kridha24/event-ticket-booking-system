from datetime import datetime, timedelta, timezone


def _auth_header(client, email="specuser@example.com", password="Password123!", name="Spec User"):
    client.post("/api/auth/register", json={"name": name, "email": email, "password": password})
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_events_require_auth_and_filter_past_events(client, admin_headers):
    unauth = client.get("/api/events")
    assert unauth.status_code == 401

    future_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    past_dt = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()

    client.post("/api/events", headers=admin_headers, json={
        "event_code": "FUT-01", "name": "Future Show", "venue": "Delhi",
        "category": "Concert", "date_time": future_dt, "ticket_price": 500, "seats_available": 50
    })
    client.post("/api/events", headers=admin_headers, json={
        "event_code": "PAST-01", "name": "Past Show", "venue": "Delhi",
        "category": "Concert", "date_time": past_dt, "ticket_price": 500, "seats_available": 50
    })

    user_headers = _auth_header(client)
    res = client.get("/api/events", headers=user_headers)
    assert res.status_code == 200
    codes = [e["event_code"] for e in res.json()]
    assert "FUT-01" in codes
    assert "PAST-01" not in codes


def test_spec_book_and_cancel_routes_with_more_than_six_tickets(client, admin_headers):
    future_dt = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    ev_res = client.post("/api/events", headers=admin_headers, json={
        "event_code": "SPEC-10", "name": "Mega Fest", "venue": "Mumbai",
        "category": "Concert", "date_time": future_dt, "ticket_price": 1000, "seats_available": 25
    })
    event_id = ev_res.json()["id"]
    user_headers = _auth_header(client, email="bulk@example.com")

    book_res = client.post(f"/api/events/{event_id}/book", headers=user_headers, json={"tickets": 10})
    assert book_res.status_code == 201
    booking_id = book_res.json()["id"]
    assert book_res.json()["tickets"] == 10

    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"
