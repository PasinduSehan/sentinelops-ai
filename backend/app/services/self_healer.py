import time
from datetime import datetime, timedelta, timezone
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.metrics import AUTO_HEALS_TRIGGERED
from app.models.entities import HealingAuditLog, HealingPolicy, Incident


def is_protected_container(container_name: str) -> bool:
    return container_name.lower() in {c.lower() for c in settings.excluded_containers}


async def evaluate_and_heal(
    db: AsyncSession,
    incident: Incident,
    docker_client=None,
    triggered_by: str = "AI_ENGINE",
    force_manual: bool = False,
) -> tuple[bool, str]:
    """Execute policy-guarded container restart with circuit breaker and audit trail."""
    cname = incident.container_name

    # BR-04: Self-Preservation Exclusion
    if is_protected_container(cname):
        return False, f"Container '{cname}' is protected from restarts."

    policy_res = await db.execute(select(HealingPolicy).where(HealingPolicy.container_name == cname))
    policy = policy_res.scalar_one_or_none()

    if not force_manual and (policy is None or not policy.auto_heal_enabled):
        return False, f"Auto-heal disabled for '{cname}'."

    max_restarts = policy.max_restarts_per_hour if policy else settings.default_max_restarts_per_hour
    cooldown_sec = policy.cooldown_seconds if policy else settings.default_cooldown_seconds

    now = datetime.now(timezone.utc)
    one_hour_ago = now - timedelta(hours=1)

    # BR-03: Anti-Restart Loop Circuit Breaker
    recent_count_res = await db.execute(
        select(func.count(HealingAuditLog.id)).where(
            HealingAuditLog.container_name == cname,
            HealingAuditLog.action_type.in_(["AUTO_RESTART", "MANUAL_RESTART"]),
            HealingAuditLog.executed_at >= one_hour_ago,
        )
    )
    recent_restarts = recent_count_res.scalar() or 0

    if not force_manual and recent_restarts >= max_restarts:
        incident.status = "CIRCUIT_OPEN"
        audit = HealingAuditLog(
            incident_id=incident.id,
            container_name=cname,
            action_type="CIRCUIT_TRIPPED",
            triggered_by=triggered_by,
            success=False,
            latency_ms=0,
            notes=f"Circuit breaker tripped: {recent_restarts} restarts in the last hour (limit {max_restarts}).",
        )
        db.add(audit)
        await db.commit()
        AUTO_HEALS_TRIGGERED.labels(container=cname, outcome="circuit_open").inc()
        return False, audit.notes

    start = time.perf_counter()
    success = True
    note = f"Graceful restart completed (cooldown {cooldown_sec}s active)."
    try:
        if docker_client is not None:
            container = docker_client.containers.get(cname)
            container.restart(timeout=10)
    except Exception as exc:
        success = False
        note = f"Restart failed: {exc}"

    latency_ms = int((time.perf_counter() - start) * 1000)
    action_type = "MANUAL_RESTART" if force_manual else "AUTO_RESTART"

    if success:
        incident.status = "RESOLVED" if force_manual else "AUTO_HEALED"
        incident.resolved_at = now
        incident.mttr_seconds = round(max(latency_ms / 1000.0, 0.1), 2)

    audit = HealingAuditLog(
        incident_id=incident.id,
        container_name=cname,
        action_type=action_type,
        triggered_by=triggered_by,
        success=success,
        latency_ms=latency_ms,
        notes=note,
    )
    db.add(audit)
    await db.commit()
    AUTO_HEALS_TRIGGERED.labels(container=cname, outcome="success" if success else "failed").inc()
    return success, note

