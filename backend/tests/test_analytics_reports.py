from tests.conftest import auth_headers


def test_dashboard_analytics_and_pdf_reports(client):
    r = client.post(
        "/api/auth/register",
        json={"full_name": "Reports User", "email": "reports@predixora.ai", "password": "Password123!"},
    )
    tok = r.json()["access_token"]
    m = client.post(
        "/api/machines",
        headers=auth_headers(tok),
        json={"name": "Chiller Motor C1", "asset_code": "CHL-01", "location": "Plant North"},
    )
    mid = m.json()["id"]

    # Seed one prediction (which also stores a sensor reading)
    p = client.post(
        "/api/predictions",
        headers=auth_headers(tok),
        json={
            "machine_id": mid,
            "Sensor_Temp_C": 72.1,
            "Sensor_Vibration_mm": 1.45,
            "Sensor_Voltage_V": 219.8,
            "Temperature_Rolling_Mean_12h": 70.5,
            "Vibration_Rolling_Std_12h": 0.22,
        },
    )
    assert p.status_code == 201

    dash = client.get("/api/dashboard/summary", headers=auth_headers(tok))
    assert dash.status_code == 200
    assert dash.json()["kpis"]["total_machines"] == 1
    assert dash.json()["kpis"]["total_predictions"] == 1

    trends = client.get(f"/api/analytics/trends?machine_id={mid}", headers=auth_headers(tok))
    assert trends.status_code == 200
    tb = trends.json()
    assert tb["count"] >= 1
    assert tb["has_data"] is True
    assert tb["source_breakdown"]["prediction_input"] >= 1
    assert tb["summary"] is not None
    assert "temp_avg" in tb["summary"] and "vib_avg" in tb["summary"] and "volt_avg" in tb["summary"]

    # Machine with zero readings must return has_data=False and summary=None (no fake data)
    m_empty = client.post(
        "/api/machines",
        headers=auth_headers(tok),
        json={"name": "Empty Asset", "asset_code": "EMP-01"},
    ).json()
    empty_trends = client.get(f"/api/analytics/trends?machine_id={m_empty['id']}", headers=auth_headers(tok))
    assert empty_trends.status_code == 200
    assert empty_trends.json()["has_data"] is False
    assert empty_trends.json()["summary"] is None
    assert empty_trends.json()["series"] == []

    pa = client.get("/api/analytics/predictions", headers=auth_headers(tok))
    assert pa.status_code == 200
    assert pa.json()["count"] == 1

    fi = client.get("/api/analytics/feature-importance")
    assert fi.status_code == 200
    fib = fi.json()
    assert len(fib["importances"]) == 5
    # Verify exact unmodified Colab model importances and zero recall
    assert fib["importances"][0] == {"feature": "Sensor_Vibration_mm", "importance": 0.385154}
    assert fib["importances"][1] == {"feature": "Temperature_Rolling_Mean_12h", "importance": 0.264124}
    assert fib["importances"][2] == {"feature": "Sensor_Temp_C", "importance": 0.261841}
    assert fib["importances"][3] == {"feature": "Vibration_Rolling_Std_12h", "importance": 0.05572}
    assert fib["importances"][4] == {"feature": "Sensor_Voltage_V", "importance": 0.033161}
    assert fib["evaluation"]["recall_class_1"] == 0.0
    assert fib["evaluation"]["confusion_matrix"] == [[1990, 0], [3, 0]]

    # Verify leak-free diagnosis artifact preserves original baseline & real comparison
    diag = client.get("/api/analytics/diagnosis")
    assert diag.status_code == 200
    db = diag.json()
    assert db["splits"]["chronological_verified"] is True
    assert db["splits"]["untouched_test"]["rows"] == 1993
    assert db["splits"]["untouched_test"]["failures"] == 3
    assert db["original_preserved_model"]["untouched_test_metrics"]["confusion_matrix"] == [[1990, 0], [3, 0]]
    assert len(db["model_comparison"]) == 5
    assert len(db["validation_pr_curves"]["original_rf"]) > 5
    assert len(db["validation_threshold_sweep"]["original_rf"]) >= 10

    rep = client.get("/api/reports/summary", headers=auth_headers(tok))
    assert rep.status_code == 200
    assert rep.json()["fleet"]["total_machines"] == 2

    # Verify real downloadable PDF bytes
    fleet_pdf = client.get("/api/reports/summary/pdf", headers=auth_headers(tok))
    assert fleet_pdf.status_code == 200
    assert fleet_pdf.headers["content-type"] == "application/pdf"
    assert fleet_pdf.content.startswith(b"%PDF-")

    machine_pdf = client.get(f"/api/reports/machine/{mid}/pdf", headers=auth_headers(tok))
    assert machine_pdf.status_code == 200
    assert machine_pdf.headers["content-type"] == "application/pdf"
    assert machine_pdf.content.startswith(b"%PDF-")
