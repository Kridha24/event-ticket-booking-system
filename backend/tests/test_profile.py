"""Tests for updating the logged-in user's profile (PUT /api/auth/me)."""


def test_user_can_update_profile_name_and_receive_fresh_token(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Old Name", "email": "profile@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201

    login = client.post(
        "/api/auth/login",
        json={"email": "profile@example.com", "password": "Password123!"},
    )
    token = login.json()["access_token"]

    res = client.put(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": "Mihir Shekhar"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["name"] == "Mihir Shekhar"
    assert data["user"]["email"] == "profile@example.com"
    assert data["access_token"]


def test_update_profile_requires_authentication(client):
    res = client.put("/api/auth/me", json={"name": "Hacker"})
    assert res.status_code == 401
