"""Strict TDD RED tests for idempotent demo seeding and Google OAuth removal."""

from app.models import Event, EventTier, PromoCode, User
from app.security import verify_password
from seed import seed_data
from tests.conftest import TestingSessionLocal


def test_seed_data_idempotent_demo_users_events_and_promos(client):
    db = TestingSessionLocal()
    try:
        seed_data(db)
        first_user_count = db.query(User).count()
        first_event_count = db.query(Event).count()
        first_tier_count = db.query(EventTier).count()
        first_promo_count = db.query(PromoCode).count()

        assert first_event_count >= 4
        tiered_events = (
            db.query(EventTier.event_id).distinct().count()
        )
        assert tiered_events >= 4

        demo = db.query(User).filter(User.email == "demo@stagepass.dev").first()
        host = db.query(User).filter(User.email == "host@stagepass.dev").first()
        assert demo is not None and demo.role == "user"
        assert verify_password("DemoPass123!", demo.password_hash)
        assert host is not None and host.role == "organizer"
        assert verify_password("HostPass123!", host.password_hash)

        for code in ("STAGE10", "VIP20", "WELCOME20"):
            promo = db.query(PromoCode).filter(PromoCode.code == code).first()
            assert promo is not None and promo.is_active is True

        # Second call must be strictly idempotent
        seed_data(db)
        assert db.query(User).count() == first_user_count
        assert db.query(Event).count() == first_event_count
        assert db.query(EventTier).count() == first_tier_count
        assert db.query(PromoCode).count() == first_promo_count
    finally:
        db.close()


def test_google_oauth_route_removed_and_standard_auth_works(client):
    google_res = client.post("/api/auth/google", json={"credential": "fake-token"})
    assert google_res.status_code in (404, 405)

    reg = client.post(
        "/api/auth/register",
        json={"name": "Standard User", "email": "std@stagepass.dev", "password": "Password123!"},
    )
    assert reg.status_code == 201

    login = client.post(
        "/api/auth/login",
        json={"email": "std@stagepass.dev", "password": "Password123!"},
    )
    assert login.status_code == 200
    assert "access_token" in login.json()
