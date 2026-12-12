from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from app.models import Event, User
from app.security import create_access_token, hash_password
from tests.conftest import TestingSessionLocal


def _seed_admin_user_and_events():
    db = TestingSessionLocal()
    admin = User(
        name="Admin",
        email="admin_pro@example.com",
        password_hash=hash_password("Admin123!"),
        role="admin",
    )
    buyer = User(
        name="Buyer",
        email="buyer_pro@example.com",
        password_hash=hash_password("Buyer123!"),
        role="user",
    )
    future_ev = Event(
        event_code="EVT-PRO-1",
        name="Global AI Summit",
        venue="Bharat Mandapam, Delhi",
        category="Tech",
        date_time=datetime.now(timezone.utc) + timedelta(days=15),
        ticket_price=1000.0,
        seats_available=10,
    )
    past_ev = Event(
        event_code="EVT-PAST-1",
        name="Old Concert",
        venue="Mumbai",
        category="Concert",
        date_time=datetime.now(timezone.utc) - timedelta(days=2),
        ticket_price=500.0,
        seats_available=20,
    )
    db.add_all([admin, buyer, future_ev, past_ev])
    db.commit()
    db.refresh(admin)
    db.refresh(buyer)
    db.refresh(future_ev)
    db.refresh(past_ev)

    admin_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': admin.email, 'role': 'admin', 'user_id': admin.id})}"
    }
    buyer_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': buyer.email, 'role': 'user', 'user_id': buyer.id})}"
    }
    ids = (admin_headers, buyer_headers, buyer.id, future_ev.id, past_ev.id)
    db.close()
    return ids


def test_cannot_delete_event_with_active_bookings(client):
    admin_h, buyer_h, _, future_id, _ = _seed_admin_user_and_events()
    book = client.post("/api/bookings", headers=buyer_h, json={"event_id": future_id, "tickets": 2})
    assert book.status_code == 201

    del_res = client.delete(f"/api/events/{future_id}", headers=admin_h)
    assert del_res.status_code == 400
    assert "active confirmed bookings" in del_res.json()["detail"].lower()


def test_cannot_book_past_event(client):
    _, buyer_h, _, _, past_id = _seed_admin_user_and_events()
    res = client.post("/api/bookings", headers=buyer_h, json={"event_id": past_id, "tickets": 1})
    assert res.status_code == 400
    assert "started or passed" in res.json()["detail"].lower()


def test_admin_analytics_revenue_and_occupancy(client):
    admin_h, buyer_h, _, future_id, _ = _seed_admin_user_and_events()
    client.post("/api/bookings", headers=buyer_h, json={"event_id": future_id, "tickets": 4})

    forbid = client.get("/api/events/analytics", headers=buyer_h)
    assert forbid.status_code == 403

    res = client.get("/api/events/analytics", headers=admin_h)
    assert res.status_code == 200
    data = res.json()
    assert data["total_tickets_sold"] == 4
    assert data["total_revenue"] == 4000.0

    summit = next(e for e in data["events"] if e["event_code"] == "EVT-PRO-1")
    assert summit["tickets_sold"] == 4
    assert summit["seats_available"] == 6
    assert summit["occupancy_pct"] == 40.0


def test_concurrent_bookings_prevent_overbooking():
    from app.schemas import BookingCreate
    from app.services import booking_service

    _, _, buyer_id, _, _ = _seed_admin_user_and_events()
    db = TestingSessionLocal()
    scarce_event = Event(
        event_code="EVT-RACE-1",
        name="Exclusive VIP Drop",
        venue="Bengaluru",
        category="Concert",
        date_time=datetime.now(timezone.utc) + timedelta(days=5),
        ticket_price=2500.0,
        seats_available=2,
    )
    db.add(scarce_event)
    db.commit()
    db.refresh(scarce_event)
    scarce_id = scarce_event.id
    db.close()

    def attempt_book(_):
        session = TestingSessionLocal()
        try:
            user = session.query(User).filter(User.id == buyer_id).first()
            booking_service.create_booking(
                session, user, BookingCreate(event_id=scarce_id, tickets=2)
            )
            return "SUCCESS"
        except Exception:
            session.rollback()
            return "REJECTED"
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(attempt_book, range(8)))

    assert results.count("SUCCESS") == 1
    assert results.count("REJECTED") == 7

    verify_db = TestingSessionLocal()
    final_ev = verify_db.query(Event).filter(Event.id == scarce_id).first()
    assert final_ev.seats_available == 0
    verify_db.close()
