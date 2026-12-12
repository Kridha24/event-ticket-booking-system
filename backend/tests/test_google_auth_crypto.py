"""Strict TDD tests for RSA-2048 JWT signing, AES-256-GCM encryption, and Google OAuth."""

import time
import pytest
from jose import jwt
from app.config import settings
from app.models import User
from app.security import ALGORITHM, create_access_token, decrypt_at_rest, encrypt_at_rest
from tests.conftest import TestingSessionLocal


def test_rsa256_signing_and_aes256_gcm_roundtrip():
    assert ALGORITHM == "RS256"
    token = create_access_token({"sub": "rsa@example.com", "role": "user", "user_id": 1})
    header = jwt.get_unverified_header(token)
    assert header["alg"] == "RS256"

    c1 = encrypt_at_rest("google-sub-12345")
    c2 = encrypt_at_rest("google-sub-12345")
    assert c1 != "google-sub-12345"
    assert c1 != c2  # Random 96-bit nonce per encryption
    assert decrypt_at_rest(c1) == "google-sub-12345"
    assert decrypt_at_rest(c2) == "google-sub-12345"

    with pytest.raises(ValueError):
        decrypt_at_rest(c1[:-4] + "AAAA")


def test_google_auth_creates_user_with_encrypted_sub_and_rs256_token(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id.apps.googleusercontent.com")

    def fake_verify(credential: str) -> dict:
        assert credential == "valid-google-id-token"
        return {
            "sub": "109876543210",
            "email": "guser@example.com",
            "name": "Google User",
            "email_verified": "true",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "iss": "https://accounts.google.com",
            "exp": str(int(time.time()) + 3600),
        }

    monkeypatch.setattr("app.routers.auth.verify_google_id_token", fake_verify)

    res = client.post("/api/auth/google", json={"credential": "valid-google-id-token"})
    assert res.status_code == 200
    token = res.json()["access_token"]
    assert jwt.get_unverified_header(token)["alg"] == "RS256"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "guser@example.com"
    assert me.json()["role"] == "user"

    db = TestingSessionLocal()
    try:
        user = db.query(User).filter(User.email == "guser@example.com").first()
        assert user is not None
        assert user.role == "user"
        assert user.google_sub_encrypted is not None
        assert user.google_sub_encrypted != "109876543210"
        assert decrypt_at_rest(user.google_sub_encrypted) == "109876543210"
    finally:
        db.close()


def test_google_auth_rejects_unverified_email_or_wrong_audience(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "expected-client-id")

    def bad_aud(_cred: str) -> dict:
        return {
            "sub": "111",
            "email": "evil@example.com",
            "email_verified": "true",
            "aud": "wrong-client-id",
            "iss": "https://accounts.google.com",
            "exp": str(int(time.time()) + 3600),
        }

    monkeypatch.setattr("app.routers.auth.verify_google_id_token", bad_aud)
    assert client.post("/api/auth/google", json={"credential": "tok"}).status_code == 401

    def unverified(_cred: str) -> dict:
        return {
            "sub": "111",
            "email": "unv@example.com",
            "email_verified": "false",
            "aud": "expected-client-id",
            "iss": "https://accounts.google.com",
            "exp": str(int(time.time()) + 3600),
        }

    monkeypatch.setattr("app.routers.auth.verify_google_id_token", unverified)
    assert client.post("/api/auth/google", json={"credential": "tok"}).status_code == 401
