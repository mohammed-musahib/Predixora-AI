from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.machine import Machine
from app.models.prediction import Prediction
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.services.ml_service import ml_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machines = (
        db.query(Machine)
        .filter(Machine.owner_id == current_user.id)
        .order_by(Machine.updated_at.desc())
        .all()
    )
    predictions = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.user_id == current_user.id)
        .order_by(Prediction.predicted_at.desc())
        .limit(12)
        .all()
    )
    total_predictions = (
        db.query(Prediction).filter(Prediction.user_id == current_user.id).count()
    )
    total_readings = (
        db.query(SensorReading)
        .join(Machine, SensorReading.machine_id == Machine.id)
        .filter(Machine.owner_id == current_user.id)
        .count()
    )

    healthy_count = sum(1 for m in machines if m.status == "healthy")
    warning_count = sum(1 for m in machines if m.status == "warning")
    critical_count = sum(1 for m in machines if m.status == "critical")
    offline_count = sum(1 for m in machines if m.status == "offline")
    failure_alerts = (
        db.query(Prediction)
        .filter(Prediction.user_id == current_user.id, Prediction.failure_in_24_hours == 1)
        .count()
    )

    machine_overview = [
        {
            "id": m.id,
            "name": m.name,
            "asset_code": m.asset_code,
            "machine_type": m.machine_type,
            "location": m.location,
            "status": m.status,
            "updated_at": m.updated_at.isoformat(),
        }
        for m in machines[:8]
    ]

    recent_activity = [
        {
            "id": f"pred-{p.id}",
            "type": "alert" if p.failure_in_24_hours == 1 else "prediction",
            "title": (
                f"Potential failure flagged on {p.machine.name}"
                if p.failure_in_24_hours == 1
                else f"Health check completed on {p.machine.name}"
            ),
            "asset_code": p.machine.asset_code,
            "risk_level": p.risk_level,
            "probability": p.failure_probability,
            "timestamp": p.predicted_at.isoformat(),
            "is_placeholder": p.is_placeholder,
        }
        for p in predictions
    ]

    return {
        "kpis": {
            "total_machines": len(machines),
            "healthy_machines": healthy_count,
            "warning_machines": warning_count,
            "critical_machines": critical_count,
            "offline_machines": offline_count,
            "potential_failure_alerts": failure_alerts,
            "total_predictions": total_predictions,
            "total_readings": total_readings,
        },
        "health_breakdown": [
            {"name": "Healthy", "value": healthy_count, "color": "#10B981"},
            {"name": "Warning", "value": warning_count, "color": "#F59E0B"},
            {"name": "Critical", "value": critical_count, "color": "#F43F5E"},
            {"name": "Offline", "value": offline_count, "color": "#64748B"},
        ],
        "machines": machine_overview,
        "recent_activity": recent_activity,
        "model_status": {
            "loaded": ml_service.loaded,
            "mode": "real_model" if ml_service.loaded else "placeholder",
            "model_version": (ml_service.metadata or {}).get("model_version", "placeholder-no-pkl"),
        },
    }
