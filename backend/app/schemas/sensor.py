from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class SensorReadingCreate(BaseModel):
    machine_id: int
    recorded_at: datetime
    sensor_temp_c: float = Field(..., alias="Sensor_Temp_C", ge=-50, le=300)
    sensor_vibration_mm: float = Field(..., alias="Sensor_Vibration_mm", ge=0, le=100)
    sensor_voltage_v: float = Field(..., alias="Sensor_Voltage_V", ge=0, le=1000)
    temperature_rolling_mean_12h: Optional[float] = Field(
        None, alias="Temperature_Rolling_Mean_12h", ge=-50, le=300
    )
    vibration_rolling_std_12h: Optional[float] = Field(
        None, alias="Vibration_Rolling_Std_12h", ge=0, le=100
    )
    source: str = Field(default="manual", max_length=32)

    model_config = ConfigDict(populate_by_name=True)


class SensorReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    machine_id: int
    recorded_at: datetime
    sensor_temp_c: float
    sensor_vibration_mm: float
    sensor_voltage_v: float
    temperature_rolling_mean_12h: Optional[float] = None
    vibration_rolling_std_12h: Optional[float] = None
    source: str
    created_at: datetime


class CsvUploadResponse(BaseModel):
    machine_id: int
    filename: str
    rows_uploaded: int
    rows_inserted: int
    rows_with_rolling_features: int
    warmup_rows_without_rolling: int
    source_label: str = "csv_upload"
    message: str
