"""Tests for RSA-2048 JWT signing and AES-256-GCM at-rest encryption."""

import pytest
from jose import jwt
from app.security import ALGORITHM, create_access_token, decrypt_at_rest, encrypt_at_rest


def test_rsa256_signing_and_aes256_gcm_roundtrip():
    assert ALGORITHM == "RS256"
    token = create_access_token({"sub": "rsa@example.com", "role": "user", "user_id": 1})
    header = jwt.get_unverified_header(token)
    assert header["alg"] == "RS256"

    c1 = encrypt_at_rest("sensitive-secret-12345")
    c2 = encrypt_at_rest("sensitive-secret-12345")
    assert c1 != "sensitive-secret-12345"
    assert c1 != c2  # Random 96-bit nonce per encryption
    assert decrypt_at_rest(c1) == "sensitive-secret-12345"
    assert decrypt_at_rest(c2) == "sensitive-secret-12345"

    with pytest.raises(ValueError):
        decrypt_at_rest(c1[:-4] + "AAAA")
