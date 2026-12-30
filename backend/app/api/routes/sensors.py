from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_machine
from app.core.database import get_db
from app.models.machine import Machine
from app.models.sensor_reading import SensorReading
from app.models.user import User
from app.schemas.sensor import CsvUploadResponse, SensorReadingCreate, SensorReadingOut
from app.services.telemetry_service import compute_rolling_for_manual_reading, parse_telemetry_csv

router = APIRouter(prefix="/sensors", tags=["Sensor Monitoring"])


@router.post("", response_model=SensorReadingOut, status_code=status.HTTP_201_CREATED)
def create_sensor_reading(
    payload: SensorReadingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, payload.machine_id, current_user)

    temp_mean = payload.temperature_rolling_mean_12h
    vib_std = payload.vibration_rolling_std_12h
    if temp_mean is None or vib_std is None:
        calc_tmean, calc_vstd = compute_rolling_for_manual_reading(
            db,
            machine_id=machine.id,
            recorded_at=payload.recorded_at,
            sensor_temp_c=payload.sensor_temp_c,
            sensor_vibration_mm=payload.sensor_vibration_mm,
        )
        if temp_mean is None:
            temp_mean = calc_tmean
        if vib_std is None:
            vib_std = calc_vstd

    reading = SensorReading(
        machine_id=machine.id,
        recorded_at=payload.recorded_at,
        sensor_temp_c=payload.sensor_temp_c,
        sensor_vibration_mm=payload.sensor_vibration_mm,
        sensor_voltage_v=payload.sensor_voltage_v,
        temperature_rolling_mean_12h=temp_mean,
        vibration_rolling_std_12h=vib_std,
        source=payload.source or "manual",
    )
    db.add(reading)
    db.commit()
    db.refresh(reading)
    return SensorReadingOut.model_validate(reading)


@router.post("/upload-csv", response_model=CsvUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_sensor_csv(
    machine_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    machine = get_owned_machine(db, machine_id, current_user)
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .csv file.",
        )

    max_bytes = 10 * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="CSV file exceeds the 10 MB upload limit.",
        )

    parsed_rows = parse_telemetry_csv(content)

    # Save newest up to 2,000 rows per upload batch? Save all parsed rows cleanly in bulk
    objects = [
        SensorReading(
            machine_id=machine.id,
            recorded_at=r["recorded_at"],
            sensor_temp_c=r["sensor_temp_c"],
            sensor_vibration_mm=r["sensor_vibration_mm"],
            sensor_voltage_v=r["sensor_voltage_v"],
            temperature_rolling_mean_12h=r["temperature_rolling_mean_12h"],
            vibration_rolling_std_12h=r["vibration_rolling_std_12h"],
            source="csv_upload",
        )
        for r in parsed_rows
    ]
    db.bulk_save_objects(objects)
    db.commit()

    with_rolling = sum(1 for r in parsed_rows if r["temperature_rolling_mean_12h"] is not None)
    warmup = len(parsed_rows) - with_rolling

    return CsvUploadResponse(
        machine_id=machine.id,
        filename=file.filename,
        rows_uploaded=len(parsed_rows),
        rows_inserted=len(objects),
        rows_with_rolling_features=with_rolling,
        warmup_rows_without_rolling=warmup,
        message=(
            f"Imported {len(objects):,} historical readings from '{file.filename}' "
            f"({with_rolling:,} with full 12-hour rolling features, {warmup} warm-up rows)."
        ),
    )


@router.get("", response_model=list[SensorReadingOut])
def list_sensor_readings(
    machine_id: int | None = Query(None),
    limit: int = Query(150, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(SensorReading).join(Machine, SensorReading.machine_id == Machine.id).filter(
        Machine.owner_id == current_user.id
    )
    if machine_id is not None:
        get_owned_machine(db, machine_id, current_user)
        q = q.filter(SensorReading.machine_id == machine_id)

    rows = q.order_by(SensorReading.recorded_at.desc()).limit(limit).all()
    return [SensorReadingOut.model_validate(r) for r in rows]
