from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Machine(Base):
    __tablename__ = "machines"
    __table_args__ = (UniqueConstraint("owner_id", "asset_code", name="uq_machines_owner_asset_code"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    asset_code: Mapped[str] = mapped_column(String(80), nullable=False)
    machine_type: Mapped[str] = mapped_column(String(100), nullable=False, default="Industrial Motor")
    location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="healthy")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    owner = relationship("User", back_populates="machines")
    sensor_readings = relationship(
        "SensorReading", back_populates="machine", cascade="all, delete-orphan"
    )
    predictions = relationship(
        "Prediction", back_populates="machine", cascade="all, delete-orphan"
    )
