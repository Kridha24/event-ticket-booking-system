def test_register_user_success(client):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Mihir",
            "email": "mihir@example.com",
            "password": "Password123!",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "mihir@example.com"
    assert data["role"] == "user"
    assert "password" not in data


def test_register_duplicate_email_fails(client):
    payload = {
        "name": "Mihir",
        "email": "mihir@example.com",
        "password": "Password123!",
    }
    client.post("/api/auth/register", json=payload)
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 400


def test_login_success_returns_jwt(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Mihir",
            "email": "mihir@example.com",
            "password": "Password123!",
        },
    )
    res = client.post(
        "/api/auth/login",
        json={"email": "mihir@example.com", "password": "Password123!"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_invalid_password_fails(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Mihir",
            "email": "mihir@example.com",
            "password": "Password123!",
        },
    )
    res = client.post(
        "/api/auth/login",
        json={"email": "mihir@example.com", "password": "WrongPassword!"},
    )
    assert res.status_code == 401
