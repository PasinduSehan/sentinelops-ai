
import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    fingerprint: Mapped[str] = mapped_column(String(64), index=True)
    container_id: Mapped[str] = mapped_column(String(64))
    container_name: Mapped[str] = mapped_column(String(128), index=True)
    image_name: Mapped[str] = mapped_column(String(256), default="unknown")
    severity: Mapped[str] = mapped_column(String(20), index=True)
    raw_log_snippet: Mapped[str] = mapped_column(Text)
    ai_diagnosis_json: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(32), default="OPEN")  # OPEN, AUTO_HEALED, RESOLVED, CIRCUIT_OPEN
    occurrence_count: Mapped[int] = mapped_column(Integer, default=1)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    mttr_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)


class HealingPolicy(Base):
    __tablename__ = "healing_policies"

    container_name: Mapped[str] = mapped_column(String(128), primary_key=True)
    auto_heal_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    cooldown_seconds: Mapped[int] = mapped_column(Integer, default=120)
    max_restarts_per_hour: Mapped[int] = mapped_column(Integer, default=3)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class HealingAuditLog(Base):
    __tablename__ = "healing_audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    incident_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("incidents.id"), nullable=True)
    container_name: Mapped[str] = mapped_column(String(128), index=True)
    action_type: Mapped[str] = mapped_column(String(40))  # AUTO_RESTART, MANUAL_RESTART, CIRCUIT_TRIPPED
    triggered_by: Mapped[str] = mapped_column(String(32))  # AI_ENGINE or OPERATOR
    success: Mapped[bool] = mapped_column(Boolean, default=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    notes: Mapped[str] = mapped_column(Text, default="")
    executed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


    