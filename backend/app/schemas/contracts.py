from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class RootCauseReport(BaseModel):
    error_category: Literal[
        "DATABASE_CONNECTION",
        "OUT_OF_MEMORY",
        "UNHANDLED_EXCEPTION",
        "TIMEOUT",
        "DEPENDENCY_FAILURE",
    ]
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    summary: str
    root_cause: str
    suggested_fix: str
    fix_commands: list[str] = Field(
        default_factory=list,
        description="Exact copy-pasteable Docker or terminal commands to inspect or fix the issue",
    )
    recommended_action: Literal[
        "RESTART_CONTAINER", "SCALE_MEMORY", "INSPECT_CODE", "NO_ACTION"
    ]
    confidence_score: float = Field(ge=0.0, le=1.0)


class IncidentOut(BaseModel):
    id: str
    fingerprint: str
    container_id: str
    container_name: str
    image_name: str
    severity: str
    raw_log_snippet: str
    ai_diagnosis_json: dict
    status: str
    occurrence_count: int
    detected_at: datetime
    resolved_at: datetime | None = None
    mttr_seconds: float | None = None

    class Config:
        from_attributes = True


class HealingPolicyUpdate(BaseModel):
    auto_heal_enabled: bool
    cooldown_seconds: int = Field(default=120, ge=10, le=3600)
    max_restarts_per_hour: int = Field(default=3, ge=1, le=20)


class HealingPolicyOut(HealingPolicyUpdate):
    container_name: str
    updated_at: datetime

    class Config:
        from_attributes = True


class SimulateIncidentIn(BaseModel):
    container_name: str = "payment-api"
    log_text: str = (
        "ERROR HikariPool-1 - Connection is not available, request timed out after 30005ms.\n"
        "java.sql.SQLTransientConnectionException: Connection pool exhausted"
    )

    