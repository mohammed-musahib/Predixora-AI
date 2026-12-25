import json
import os

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_owned_machine
from app.core.database import get_db
from app.models.machine import Machine
from app.models.prediction import Prediction
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.services.ml_service import BASE_BACKEND_DIR, ml_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])
DIAGNOSIS_PATH = os.path.join(BASE_BACKEND_DIR, "ml", "model_diagnosis.json")


@router.get("/trends")
def sensor_trends(
    machine_id: int | None = Query(None),
    limit: int = Query(120, ge=10, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        db.query(SensorReading)
        .join(Machine, SensorReading.machine_id == Machine.id)
        .filter(Machine.owner_id == current_user.id)
    )
    if machine_id is not None:
        get_owned_machine(db, machine_id, current_user)
        q = q.filter(SensorReading.machine_id == machine_id)

    total_available = q.count()
    rows = q.order_by(SensorReading.recorded_at.desc()).limit(limit).all()
    rows.reverse()

    source_breakdown = {"csv_upload": 0, "manual": 0, "prediction_input": 0, "other": 0}
    for r in rows:
        key = r.source if r.source in source_breakdown else "other"
        source_breakdown[key] += 1

    series = [
        {
            "timestamp": r.recorded_at.isoformat(),
            "label": r.recorded_at.strftime("%m-%d %H:%M"),
            "temp": round(r.sensor_temp_c, 2),
            "temp_mean_12h": round(r.temperature_rolling_mean_12h, 2)
            if r.temperature_rolling_mean_12h is not None
            else None,
            "vibration": round(r.sensor_vibration_mm, 3),
            "vib_std_12h": round(r.vibration_rolling_std_12h, 3)
            if r.vibration_rolling_std_12h is not None
            else None,
            "voltage": round(r.sensor_voltage_v, 2),
            "source": r.source,
        }
        for r in rows
    ]

    summary = None
    if rows:
        temps = [r.sensor_temp_c for r in rows]
        vibs = [r.sensor_vibration_mm for r in rows]
        volts = [r.sensor_voltage_v for r in rows]
        summary = {
            "temp_min": round(min(temps), 2),
            "temp_max": round(max(temps), 2),
            "temp_avg": round(sum(temps) / len(temps), 2),
            "vib_min": round(min(vibs), 3),
            "vib_max": round(max(vibs), 3),
            "vib_avg": round(sum(vibs) / len(vibs), 3),
            "volt_min": round(min(volts), 2),
            "volt_max": round(max(volts), 2),
            "volt_avg": round(sum(volts) / len(volts), 2),
            "start_timestamp": rows[0].recorded_at.isoformat(),
            "end_timestamp": rows[-1].recorded_at.isoformat(),
        }

    return {
        "count": len(series),
        "total_available": total_available,
        "has_data": len(series) > 0,
        "source_breakdown": source_breakdown,
        "summary": summary,
        "data_origin_note": (
            "Displayed trend lines come strictly from sensor readings stored via your CSV uploads, "
            "manual entries, or prediction inputs — not live IoT hardware streams or fabricated demo points."
        ),
        "series": series,
    }


@router.get("/predictions")
def prediction_history_analytics(
    machine_id: int | None = Query(None),
    limit: int = Query(80, ge=5, le=300),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.user_id == current_user.id)
    )
    if machine_id is not None:
        get_owned_machine(db, machine_id, current_user)
        q = q.filter(Prediction.machine_id == machine_id)

    preds = q.order_by(Prediction.predicted_at.desc()).limit(limit).all()
    preds.reverse()

    series = [
        {
            "id": p.id,
            "label": p.predicted_at.strftime("%m-%d %H:%M"),
            "machine": p.machine.asset_code if p.machine else f"#{p.machine_id}",
            "probability_pct": round(p.failure_probability * 100, 1)
            if p.failure_probability is not None
            else None,
            "failure_in_24_hours": p.failure_in_24_hours,
            "risk_level": p.risk_level,
            "threshold_pct": round(p.threshold_used * 100, 1),
        }
        for p in preds
    ]
    return {
        "count": len(series),
        "alerts": sum(1 for p in preds if p.failure_in_24_hours == 1),
        "normal": sum(1 for p in preds if p.failure_in_24_hours == 0),
        "series": series,
    }


@router.get("/feature-importance")
def feature_importance():
    status_info = ml_service.get_status()
    return {
        "loaded": status_info["loaded"],
        "mode": status_info["mode"],
        "model_version": status_info["model_version"],
        "feature_order": status_info["feature_order"],
        "importances": status_info["feature_importances"],
        "evaluation": status_info["evaluation_at_default_threshold"],
        "dataset_summary": status_info["dataset_summary"],
        "honest_notes": status_info["honest_notes"],
    }


@router.get("/diagnosis")
def model_diagnosis():
    if not os.path.exists(DIAGNOSIS_PATH):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model diagnosis report not found. Run `python ml/diagnose_and_compare.py`.",
        )
    with open(DIAGNOSIS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)
