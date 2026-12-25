import io
from unittest.mock import patch

from app.services.ml_service import ml_service
from tests.conftest import auth_headers


def _setup_user_and_machine(client, email: str):
    r = client.post(
        "/api/auth/register",
        json={"full_name": "ML Tester", "email": email, "password": "Password123!"},
    )
    tok = r.json()["access_token"]
    m = client.post(
        "/api/machines",
        headers=auth_headers(tok),
        json={"name": "Pump Motor P2", "asset_code": "PMP-P2", "location": "Zone B"},
    )
    return tok, m.json()["id"]


def test_sensors_csv_prediction_and_placeholder_mode(client):
    tok, mid = _setup_user_and_machine(client, "ml@predixora.ai")

    # Manual reading (computes rolling features automatically)
    sr = client.post(
        "/api/sensors",
        headers=auth_headers(tok),
        json={
            "machine_id": mid,
            "recorded_at": "2024-01-01T00:00:00Z",
            "Sensor_Temp_C": 66.5,
            "Sensor_Vibration_mm": 1.15,
            "Sensor_Voltage_V": 220.4,
        },
    )
    assert sr.status_code == 201
    assert sr.json()["temperature_rolling_mean_12h"] == 66.5

    # Invalid temperature rejected (422)
    bad_sr = client.post(
        "/api/sensors",
        headers=auth_headers(tok),
        json={
            "machine_id": mid,
            "recorded_at": "2024-01-01T01:00:00Z",
            "Sensor_Temp_C": 9999,
            "Sensor_Vibration_mm": 1.1,
            "Sensor_Voltage_V": 220.0,
        },
    )
    assert bad_sr.status_code == 422

    # CSV upload with 15 hourly rows
    csv_lines = ["Timestamp,Sensor_Temp_C,Sensor_Vibration_mm,Sensor_Voltage_V"]
    for h in range(15):
        csv_lines.append(f"2024-01-02 {h:02d}:00:00,{65 + h * 0.2:.2f},{1.1 + h * 0.02:.3f},220.1")
    csv_bytes = "\n".join(csv_lines).encode("utf-8")

    up = client.post(
        "/api/sensors/upload-csv",
        headers=auth_headers(tok),
        data={"machine_id": str(mid)},
        files={"file": ("sample.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert up.status_code == 201
    assert up.json()["rows_inserted"] == 15
    assert up.json()["rows_with_rolling_features"] == 4
    assert up.json()["warmup_rows_without_rolling"] == 11

    # Missing required CSV column rejected cleanly
    bad_csv = b"Timestamp,Sensor_Temp_C\n2024-01-02 00:00:00,65.0"
    up_bad = client.post(
        "/api/sensors/upload-csv",
        headers=auth_headers(tok),
        data={"machine_id": str(mid)},
        files={"file": ("bad.csv", io.BytesIO(bad_csv), "text/csv")},
    )
    assert up_bad.status_code == 400

    # Real Random Forest inference
    pred = client.post(
        "/api/predictions",
        headers=auth_headers(tok),
        json={
            "machine_id": mid,
            "Sensor_Temp_C": 66.2,
            "Sensor_Vibration_mm": 1.18,
            "Sensor_Voltage_V": 220.0,
            "Temperature_Rolling_Mean_12h": 65.8,
            "Vibration_Rolling_Std_12h": 0.17,
            "threshold": 0.50,
        },
    )
    assert pred.status_code == 201
    pb = pred.json()
    assert pb["is_placeholder"] is False
    assert pb["failure_in_24_hours"] in (0, 1)
    assert 0.0 <= pb["failure_probability"] <= 1.0
    assert pb["recommendation"]

    # Placeholder fallback mode behaves explicitly and honestly when model missing
    with patch.object(ml_service, "loaded", False), patch.object(ml_service, "model", None):
        ph = client.post(
            "/api/predictions",
            headers=auth_headers(tok),
            json={
                "machine_id": mid,
                "Sensor_Temp_C": 70.0,
                "Sensor_Vibration_mm": 1.5,
                "Sensor_Voltage_V": 220.0,
                "Temperature_Rolling_Mean_12h": 68.0,
                "Vibration_Rolling_Std_12h": 0.25,
            },
        )
        assert ph.status_code == 201
        assert ph.json()["is_placeholder"] is True
        assert ph.json()["failure_probability"] is None
        assert "PLACEHOLDER MODE" in ph.json()["recommendation"]
