from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SensorReading(Base):
    __tablename__ = "sensor_readings"
    __table_args__ = (
        Index("ix_sensor_readings_machine_time", "machine_id", "recorded_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    machine_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    sensor_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    sensor_vibration_mm: Mapped[float] = mapped_column(Float, nullable=False)
    sensor_voltage_v: Mapped[float] = mapped_column(Float, nullable=False)
    temperature_rolling_mean_12h: Mapped[float | None] = mapped_column(Float, nullable=True)
    vibration_rolling_std_12h: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    machine = relationship("Machine", back_populates="sensor_readings")
    prediction = relationship("Prediction", back_populates="sensor_reading", uselist=False)
