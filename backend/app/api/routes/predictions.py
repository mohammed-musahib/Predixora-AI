from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_owned_machine
from app.core.database import get_db
from app.models.prediction import Prediction
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.schemas.prediction import PredictionOut, PredictionRequest
from app.services.ml_service import ml_service
from app.services.recommendation_service import build_recommendation

router = APIRouter(prefix="/predictions", tags=["AI Predictions"])


def _serialize_prediction(pred: Prediction) -> PredictionOut:
    out = PredictionOut.model_validate(pred)
    if pred.machine is not None:
        out.machine_name = pred.machine.name
        out.asset_code = pred.machine.asset_code
    return out


@router.post("", response_model=PredictionOut, status_code=status.HTTP_201_CREATED)
def run_prediction(
    payload: PredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, payload.machine_id, current_user)

    result = ml_service.predict(
        sensor_temp_c=payload.Sensor_Temp_C,
        sensor_vibration_mm=payload.Sensor_Vibration_mm,
        sensor_voltage_v=payload.Sensor_Voltage_V,
        temperature_rolling_mean_12h=payload.Temperature_Rolling_Mean_12h,
        vibration_rolling_std_12h=payload.Vibration_Rolling_Std_12h,
        threshold=payload.threshold,
    )

    baselines = (ml_service.metadata or {}).get("feature_baselines")
    recommendation = build_recommendation(
        failure_in_24_hours=result["failure_in_24_hours"],
        failure_probability=result["failure_probability"],
        is_placeholder=result["is_placeholder"],
        sensor_temp_c=payload.Sensor_Temp_C,
        sensor_vibration_mm=payload.Sensor_Vibration_mm,
        sensor_voltage_v=payload.Sensor_Voltage_V,
        temperature_rolling_mean_12h=payload.Temperature_Rolling_Mean_12h,
        vibration_rolling_std_12h=payload.Vibration_Rolling_Std_12h,
        baselines=baselines,
    )

    sensor_reading_id = None
    if payload.save_sensor_reading:
        reading = SensorReading(
            machine_id=machine.id,
            recorded_at=payload.recorded_at or datetime.now(timezone.utc),
            sensor_temp_c=payload.Sensor_Temp_C,
            sensor_vibration_mm=payload.Sensor_Vibration_mm,
            sensor_voltage_v=payload.Sensor_Voltage_V,
            temperature_rolling_mean_12h=payload.Temperature_Rolling_Mean_12h,
            vibration_rolling_std_12h=payload.Vibration_Rolling_Std_12h,
            source="prediction_input",
        )
        db.add(reading)
        db.flush()
        sensor_reading_id = reading.id

    pred = Prediction(
        user_id=current_user.id,
        machine_id=machine.id,
        sensor_reading_id=sensor_reading_id,
        sensor_temp_c=payload.Sensor_Temp_C,
        sensor_vibration_mm=payload.Sensor_Vibration_mm,
        sensor_voltage_v=payload.Sensor_Voltage_V,
        temperature_rolling_mean_12h=payload.Temperature_Rolling_Mean_12h,
        vibration_rolling_std_12h=payload.Vibration_Rolling_Std_12h,
        failure_in_24_hours=result["failure_in_24_hours"],
        failure_probability=result["failure_probability"],
        risk_level=result["risk_level"],
        threshold_used=result["threshold_used"],
        model_version=result["model_version"],
        is_placeholder=result["is_placeholder"],
        recommendation=recommendation,
    )
    db.add(pred)

    # Update machine status transparently from real prediction (never overwrite on placeholder)
    if not result["is_placeholder"]:
        machine.status = result["risk_level"]
        db.add(machine)

    db.commit()
    db.refresh(pred)
    pred.machine = machine
    return _serialize_prediction(pred)


@router.get("", response_model=list[PredictionOut])
def list_predictions(
    machine_id: int | None = Query(None),
    limit: int = Query(100, ge=1, le=500),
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
    return [_serialize_prediction(p) for p in preds]


@router.get("/{prediction_id}", response_model=PredictionOut)
def get_prediction(
    prediction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    pred = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.id == prediction_id, Prediction.user_id == current_user.id)
        .first()
    )
    if not pred:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prediction not found.")
    return _serialize_prediction(pred)
