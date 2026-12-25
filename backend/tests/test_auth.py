from tests.conftest import auth_headers


def test_health_and_real_model_status(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database_connected"] is True
    assert body["model_loaded"] is True
    assert body["model_mode"] == "real_model"

    m = client.get("/api/model/status")
    assert m.status_code == 200
    mbody = m.json()
    assert mbody["feature_order"] == [
        "Sensor_Temp_C",
        "Sensor_Vibration_mm",
        "Sensor_Voltage_V",
        "Temperature_Rolling_Mean_12h",
        "Vibration_Rolling_Std_12h",
    ]
    assert mbody["target_column"] == "Failure_In_24_Hours"
    assert mbody["evaluation_at_default_threshold"]["confusion_matrix"] == [[1990, 0], [3, 0]]


def test_auth_lifecycle_and_profile(client):
    # Missing token rejected
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/machines").status_code == 401

    # Register
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Mohammed Musahib",
            "email": "musahib.test@predixora.ai",
            "password": "StrongPassword123",
            "organization": "Industrial Lab",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["email"] == "musahib.test@predixora.ai"
    assert "password" not in reg.json()["user"]
    assert "password_hash" not in reg.json()["user"]

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Duplicate",
            "email": "musahib.test@predixora.ai",
            "password": "StrongPassword123",
        },
    )
    assert dup.status_code == 409

    # Wrong password returns 401
    bad = client.post(
        "/api/auth/login",
        json={"email": "musahib.test@predixora.ai", "password": "WrongPassword!"},
    )
    assert bad.status_code == 401

    # Valid login
    login = client.post(
        "/api/auth/login",
        json={"email": "musahib.test@predixora.ai", "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]

    # Profile update
    upd = client.put(
        "/api/users/me",
        headers=auth_headers(token),
        json={"full_name": "Mohammed M.", "organization": "Reliability Ops"},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Mohammed M."

    # Password change
    pw_bad = client.put(
        "/api/users/me/password",
        headers=auth_headers(token),
        json={"current_password": "nope", "new_password": "NewPassword456"},
    )
    assert pw_bad.status_code == 400

    pw_ok = client.put(
        "/api/users/me/password",
        headers=auth_headers(token),
        json={"current_password": "StrongPassword123", "new_password": "NewPassword456"},
    )
    assert pw_ok.status_code == 200

    # Logout endpoint confirms authenticated call
    lo = client.post("/api/auth/logout", headers=auth_headers(token))
    assert lo.status_code == 200
