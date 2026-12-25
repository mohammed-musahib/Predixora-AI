from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_machine
from app.core.database import get_db
from app.models.machine import Machine
from app.models.prediction import Prediction
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.schemas.machine import ALLOWED_STATUSES, MachineCreate, MachineOut, MachineUpdate

router = APIRouter(prefix="/machines", tags=["Machines"])


def _serialize_machine(db: Session, machine: Machine) -> MachineOut:
    reading_count = (
        db.query(func.count(SensorReading.id))
        .filter(SensorReading.machine_id == machine.id)
        .scalar()
        or 0
    )
    prediction_count = (
        db.query(func.count(Prediction.id))
        .filter(Prediction.machine_id == machine.id)
        .scalar()
        or 0
    )
    last_reading = (
        db.query(SensorReading.recorded_at)
        .filter(SensorReading.machine_id == machine.id)
        .order_by(SensorReading.recorded_at.desc())
        .first()
    )
    last_pred = (
        db.query(Prediction)
        .filter(Prediction.machine_id == machine.id)
        .order_by(Prediction.predicted_at.desc())
        .first()
    )

    out = MachineOut.model_validate(machine)
    out.reading_count = int(reading_count)
    out.prediction_count = int(prediction_count)
    out.last_reading_at = last_reading[0] if last_reading else None
    if last_pred:
        out.latest_failure_probability = last_pred.failure_probability
        out.latest_risk_level = last_pred.risk_level
    return out


@router.get("", response_model=list[MachineOut])
def list_machines(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machines = (
        db.query(Machine)
        .filter(Machine.owner_id == current_user.id)
        .order_by(Machine.created_at.desc())
        .all()
    )
    return [_serialize_machine(db, m) for m in machines]


@router.post("", response_model=MachineOut, status_code=status.HTTP_201_CREATED)
def create_machine(
    payload: MachineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    status_val = payload.status.strip().lower()
    if status_val not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Status must be one of: {', '.join(sorted(ALLOWED_STATUSES))}",
        )

    asset_code = payload.asset_code.strip().upper()
    dup = (
        db.query(Machine)
        .filter(Machine.owner_id == current_user.id, Machine.asset_code == asset_code)
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Asset code '{asset_code}' already exists in your fleet.",
        )

    machine = Machine(
        owner_id=current_user.id,
        name=payload.name.strip(),
        asset_code=asset_code,
        machine_type=payload.machine_type.strip(),
        location=payload.location.strip() if payload.location else None,
        status=status_val,
        description=payload.description.strip() if payload.description else None,
    )
    db.add(machine)
    db.commit()
    db.refresh(machine)
    return _serialize_machine(db, machine)


@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, machine_id, current_user)
    return _serialize_machine(db, machine)


@router.put("/{machine_id}", response_model=MachineOut)
def update_machine(
    machine_id: int,
    payload: MachineUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, machine_id, current_user)
    updates = payload.model_dump(exclude_unset=True)

    if "status" in updates and updates["status"] is not None:
        status_val = updates["status"].strip().lower()
        if status_val not in ALLOWED_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Status must be one of: {', '.join(sorted(ALLOWED_STATUSES))}",
            )
        machine.status = status_val

    if "asset_code" in updates and updates["asset_code"] is not None:
        new_code = updates["asset_code"].strip().upper()
        if new_code != machine.asset_code:
            dup = (
                db.query(Machine)
                .filter(Machine.owner_id == current_user.id, Machine.asset_code == new_code)
                .first()
            )
            if dup:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Asset code '{new_code}' already exists in your fleet.",
                )
            machine.asset_code = new_code

    for field in ["name", "machine_type", "location", "description"]:
        if field in updates:
            val = updates[field]
            setattr(machine, field, val.strip() if isinstance(val, str) else val)

    db.add(machine)
    db.commit()
    db.refresh(machine)
    return _serialize_machine(db, machine)


@router.delete("/{machine_id}", status_code=status.HTTP_200_OK)
def delete_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, machine_id, current_user)
    db.delete(machine)
    db.commit()
    return {"message": f"Machine '{machine.name}' deleted."}
