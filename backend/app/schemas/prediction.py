from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PredictionRequest(BaseModel):
    machine_id: int
    Sensor_Temp_C: float = Field(..., ge=-50, le=300)
    Sensor_Vibration_mm: float = Field(..., ge=0, le=100)
    Sensor_Voltage_V: float = Field(..., ge=0, le=1000)
    Temperature_Rolling_Mean_12h: float = Field(..., ge=-50, le=300)
    Vibration_Rolling_Std_12h: float = Field(..., ge=0, le=100)
    threshold: float = Field(default=0.50, ge=0.05, le=0.95)
    save_sensor_reading: bool = True
    recorded_at: Optional[datetime] = None


class PredictionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    machine_id: int
    machine_name: Optional[str] = None
    asset_code: Optional[str] = None
    sensor_reading_id: Optional[int] = None
    sensor_temp_c: float
    sensor_vibration_mm: float
    sensor_voltage_v: float
    temperature_rolling_mean_12h: float
    vibration_rolling_std_12h: float
    failure_in_24_hours: int
    failure_probability: Optional[float] = None
    risk_level: str
    threshold_used: float
    model_version: str
    is_placeholder: bool
    recommendation: str
    predicted_at: datetime
