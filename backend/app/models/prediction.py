from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Prediction(Base):
    __tablename__ = "predictions"
    __table_args__ = (
        Index("ix_predictions_user_time", "user_id", "predicted_at"),
        Index("ix_predictions_machine_time", "machine_id", "predicted_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    machine_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sensor_reading_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sensor_readings.id", ondelete="SET NULL"), nullable=True
    )

    # Exact 5 model input features persisted for full auditability
    sensor_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    sensor_vibration_mm: Mapped[float] = mapped_column(Float, nullable=False)
    sensor_voltage_v: Mapped[float] = mapped_column(Float, nullable=False)
    temperature_rolling_mean_12h: Mapped[float] = mapped_column(Float, nullable=False)
    vibration_rolling_std_12h: Mapped[float] = mapped_column(Float, nullable=False)

    failure_in_24_hours: Mapped[int] = mapped_column(Integer, nullable=False)
    failure_probability: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk_level: Mapped[str] = mapped_column(String(24), nullable=False)
    threshold_used: Mapped[float] = mapped_column(Float, nullable=False, default=0.50)
    model_version: Mapped[str] = mapped_column(String(64), nullable=False)
    is_placeholder: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    predicted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="predictions")
    machine = relationship("Machine", back_populates="predictions")
    sensor_reading = relationship("SensorReading", back_populates="prediction")
