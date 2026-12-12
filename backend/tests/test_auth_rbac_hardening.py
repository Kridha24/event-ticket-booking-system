"""Strict TDD tests for JWT jti revocation, /api/auth/me, /refresh, RBAC, and IDOR ownership."""

from datetime import datetime, timedelta, timezone
from jose import jwt
from app.config import settings
from app.security import ALGORITHM, RSA_PRIVATE_KEY_PEM, create_access_token, hash_password
from tests.conftest import TestingSessionLocal
from app.models import User


def _create_user(email: str, role: str = "user", password: str = "Secret123!") -> User:
    db = TestingSessionLocal()
    try:
        user = User(name=email.split("@")[0], email=email, password_hash=hash_password(password), role=role)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    finally:
        db.close()


def test_login_me_tampered_and_expired_tokens(client):
    _create_user("alice@example.com", "user", "Secret123!")

    # Invalid password -> 401
    bad = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "WrongPassword"})
    assert bad.status_code == 401

    # Valid login -> 200 with JWT
    ok = client.post("/api/auth/login", json={"email": "alice@example.com", "password": "Secret123!"})
    assert ok.status_code == 200
    token = ok.json()["access_token"]

    # Missing header -> 401
    assert client.get("/api/auth/me").status_code == 401

    # Valid token -> 200 user profile
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"
    assert me.json()["role"] == "user"

    # Tampered token -> 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}tampered"}).status_code == 401

    # Expired token -> 401
    expired = jwt.encode(
        {"sub": "alice@example.com", "exp": datetime.now(timezone.utc) - timedelta(minutes=5)},
        RSA_PRIVATE_KEY_PEM,
        algorithm=ALGORITHM,
    )
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401


def test_logout_revokes_token_and_refresh_rotates(client):
    _create_user("bob@example.com", "user", "Secret123!")
    token = client.post(
        "/api/auth/login", json={"email": "bob@example.com", "password": "Secret123!"}
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Refresh succeeds while active
    refreshed = client.post("/api/auth/refresh", headers=headers)
    assert refreshed.status_code == 200
    new_token = refreshed.json()["access_token"]
    assert new_token

    # Logout revokes current token
    out = client.post("/api/auth/logout", headers=headers)
    assert out.status_code == 204

    # Reusing revoked token fails with 401
    assert client.get("/api/auth/me", headers=headers).status_code == 401
    assert client.get("/api/bookings/me", headers=headers).status_code == 401
    assert client.post("/api/auth/refresh", headers=headers).status_code == 401


def test_rbac_and_booking_idor_ownership(client):
    admin = _create_user("rbac_admin@example.com", "admin", "Secret123!")
    u1 = _create_user("rbac_u1@example.com", "user", "Secret123!")
    u2 = _create_user("rbac_u2@example.com", "user", "Secret123!")

    ah = {"Authorization": f"Bearer {create_access_token({'sub': admin.email, 'role': 'admin', 'user_id': admin.id})}"}
    h1 = {"Authorization": f"Bearer {create_access_token({'sub': u1.email, 'role': 'user', 'user_id': u1.id})}"}
    h2 = {"Authorization": f"Bearer {create_access_token({'sub': u2.email, 'role': 'user', 'user_id': u2.id})}"}

    # Regular user blocked from admin routes with 403
    assert client.get("/api/auth/users", headers=h1).status_code == 403

    ev = client.post(
        "/api/events",
        headers=ah,
        json={
            "event_code": "RBAC-01",
            "name": "RBAC Show",
            "venue": "Mumbai",
            "category": "Concert",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=4)).isoformat(),
            "ticket_price": 500.0,
            "seats_available": 10,
        },
    )
    assert ev.status_code == 201
    ev_id = ev.json()["id"]

    b1 = client.post(f"/api/events/{ev_id}/book", headers=h1, json={"tickets": 1})
    assert b1.status_code == 201
    b1_id = b1.json()["id"]

    # IDOR check: User 2 cannot cancel User 1's booking
    assert client.post(f"/api/bookings/{b1_id}/cancel", headers=h2).status_code == 403
    assert client.get("/api/bookings/me", headers=h2).json() == []
