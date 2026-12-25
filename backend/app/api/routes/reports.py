from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_owned_machine
from app.core.database import get_db
from app.models.machine import Machine
from app.models.prediction import Prediction
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.services.ml_service import ml_service
from app.services.report_service import generate_summary_pdf

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/summary")
def reports_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machines = db.query(Machine).filter(Machine.owner_id == current_user.id).all()
    preds = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.user_id == current_user.id)
        .order_by(Prediction.predicted_at.desc())
        .all()
    )

    machine_rows = []
    for m in machines:
        m_preds = [p for p in preds if p.machine_id == m.id]
        r_count = db.query(SensorReading).filter(SensorReading.machine_id == m.id).count()
        latest = m_preds[0] if m_preds else None
        machine_rows.append(
            {
                "id": m.id,
                "name": m.name,
                "asset_code": m.asset_code,
                "machine_type": m.machine_type,
                "location": m.location,
                "status": m.status,
                "reading_count": r_count,
                "prediction_count": len(m_preds),
                "alert_count": sum(1 for p in m_preds if p.failure_in_24_hours == 1),
                "latest_probability": latest.failure_probability if latest else None,
                "latest_risk_level": latest.risk_level if latest else None,
                "latest_prediction_at": latest.predicted_at.isoformat() if latest else None,
            }
        )

    return {
        "fleet": {
            "total_machines": len(machines),
            "healthy": sum(1 for m in machines if m.status == "healthy"),
            "warning": sum(1 for m in machines if m.status == "warning"),
            "critical": sum(1 for m in machines if m.status == "critical"),
            "total_predictions": len(preds),
            "total_alerts": sum(1 for p in preds if p.failure_in_24_hours == 1),
        },
        "machines": machine_rows,
        "model_status": {
            "mode": "real_model" if ml_service.loaded else "placeholder",
            "model_version": (ml_service.metadata or {}).get("model_version", "placeholder-no-pkl"),
        },
    }


@router.get("/summary/pdf")
def download_fleet_pdf(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machines = db.query(Machine).filter(Machine.owner_id == current_user.id).order_by(Machine.name).all()
    preds = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.user_id == current_user.id)
        .order_by(Prediction.predicted_at.desc())
        .limit(50)
        .all()
    )
    pdf_bytes = generate_summary_pdf(
        user_name=current_user.full_name,
        user_email=current_user.email,
        machines=machines,
        predictions=preds,
        model_status=ml_service.get_status(),
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="predixora_fleet_report.pdf"'},
    )


@router.get("/machine/{machine_id}/pdf")
def download_machine_pdf(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, machine_id, current_user)
    preds = (
        db.query(Prediction)
        .options(joinedload(Prediction.machine))
        .filter(Prediction.user_id == current_user.id, Prediction.machine_id == machine.id)
        .order_by(Prediction.predicted_at.desc())
        .limit(50)
        .all()
    )
    pdf_bytes = generate_summary_pdf(
        user_name=current_user.full_name,
        user_email=current_user.email,
        machines=[machine],
        predictions=preds,
        model_status=ml_service.get_status(),
        title=f"Machine Health Report — {machine.name} ({machine.asset_code})",
        machine_scope=machine,
    )
    safe_code = "".join(c for c in machine.asset_code if c.isalnum() or c in ("-", "_")) or str(machine.id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="predixora_{safe_code}_report.pdf"'},
    )
