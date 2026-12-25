from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


ALLOWED_STATUSES = {"healthy", "warning", "critical", "offline"}


class MachineBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=140)
    asset_code: str = Field(..., min_length=2, max_length=80)
    machine_type: str = Field(default="Industrial Motor", min_length=2, max_length=100)
    location: Optional[str] = Field(None, max_length=160)
    status: str = Field(default="healthy", max_length=32)
    description: Optional[str] = Field(None, max_length=1000)


class MachineCreate(MachineBase):
    pass


class MachineUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=140)
    asset_code: Optional[str] = Field(None, min_length=2, max_length=80)
    machine_type: Optional[str] = Field(None, min_length=2, max_length=100)
    location: Optional[str] = Field(None, max_length=160)
    status: Optional[str] = Field(None, max_length=32)
    description: Optional[str] = Field(None, max_length=1000)


class MachineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    name: str
    asset_code: str
    machine_type: str
    location: Optional[str] = None
    status: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    reading_count: int = 0
    prediction_count: int = 0
    latest_failure_probability: Optional[float] = None
    latest_risk_level: Optional[str] = None
    last_reading_at: Optional[datetime] = None
