"""
CSV telemetry parsing, validation, and 12-hour rolling feature engineering
matching the exact Colab notebook logic.
"""

import io
from datetime import datetime, timezone

import pandas as pd
from fastapi import HTTPException, status

REQUIRED_COLUMNS = [
    "Timestamp",
    "Sensor_Temp_C",
    "Sensor_Vibration_mm",
    "Sensor_Voltage_V",
]


def parse_telemetry_csv(content: bytes, max_rows: int = 10000) -> list[dict]:
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse CSV file: {exc}",
        ) from exc

    df.columns = df.columns.str.strip()
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"CSV is missing required columns: {', '.join(missing)}",
        )

    if df.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file contains no rows.",
        )

    if len(df) > max_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"CSV exceeds maximum allowed upload size of {max_rows:,} rows.",
        )

    try:
        df["Timestamp"] = pd.to_datetime(df["Timestamp"], utc=True)
        for col in ["Sensor_Temp_C", "Sensor_Vibration_mm", "Sensor_Voltage_V"]:
            df[col] = pd.to_numeric(df[col], errors="raise")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid timestamp or numeric sensor values in CSV: {exc}",
        ) from exc

    df = df.dropna(subset=REQUIRED_COLUMNS).sort_values("Timestamp").reset_index(drop=True)
    if df.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid rows remained after removing rows with missing required values.",
        )

    # Exact 12-hour rolling feature engineering from notebook
    df["Temperature_Rolling_Mean_12h"] = df["Sensor_Temp_C"].rolling(window=12).mean()
    df["Vibration_Rolling_Std_12h"] = df["Sensor_Vibration_mm"].rolling(window=12).std()

    rows: list[dict] = []
    for _, r in df.iterrows():
        ts = r["Timestamp"].to_pydatetime()
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        tmean = r["Temperature_Rolling_Mean_12h"]
        vstd = r["Vibration_Rolling_Std_12h"]
        rows.append(
            {
                "recorded_at": ts,
                "sensor_temp_c": round(float(r["Sensor_Temp_C"]), 4),
                "sensor_vibration_mm": round(float(r["Sensor_Vibration_mm"]), 4),
                "sensor_voltage_v": round(float(r["Sensor_Voltage_V"]), 4),
                "temperature_rolling_mean_12h": round(float(tmean), 4) if pd.notna(tmean) else None,
                "vibration_rolling_std_12h": round(float(vstd), 4) if pd.notna(vstd) else None,
            }
        )
    return rows


def compute_rolling_for_manual_reading(
    db,
    *,
    machine_id: int,
    recorded_at: datetime,
    sensor_temp_c: float,
    sensor_vibration_mm: float,
) -> tuple[float, float]:
    """Compute 12-reading rolling mean/std using up to 11 prior stored readings for this machine."""
    from app.models.sensor_reading import SensorReading

    prior = (
        db.query(SensorReading)
        .filter(SensorReading.machine_id == machine_id, SensorReading.recorded_at <= recorded_at)
        .order_by(SensorReading.recorded_at.desc())
        .limit(11)
        .all()
    )
    temps = [r.sensor_temp_c for r in reversed(prior)] + [sensor_temp_c]
    vibs = [r.sensor_vibration_mm for r in reversed(prior)] + [sensor_vibration_mm]

    temp_mean = float(pd.Series(temps).mean())
    vib_std = float(pd.Series(vibs).std(ddof=1)) if len(vibs) >= 2 else 0.0
    if pd.isna(vib_std):
        vib_std = 0.0
    return round(temp_mean, 4), round(vib_std, 4)
