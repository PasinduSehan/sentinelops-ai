from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.docker_monitor import get_docker_client, list_real_containers
from app.core.database import get_db
from app.core.metrics import INCIDENTS_DETECTED
from app.core.ws_manager import ws_manager
from app.models.entities import HealingAuditLog, HealingPolicy, Incident
from app.schemas.contracts import (
    HealingPolicyOut,
    HealingPolicyUpdate,
    IncidentOut,
    SimulateIncidentIn,
)
from app.services.ai_analyzer import analyze_log_with_ai
from app.services.log_parser import compute_fingerprint
from app.services.self_healer import evaluate_and_heal

router = APIRouter(prefix="/api/v1", tags=["sentinelops"])


@router.get("/health")
async def health():
    return {"status": "healthy", "service": "SentinelOps AI"}

@router.get("/containers")
async def get_containers():
    containers = list_real_containers()
    return {"count": len(containers), "containers": containers}

@router.get("/incidents", response_model=list[IncidentOut])
async def list_incidents(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Incident).order_by(desc(Incident.detected_at)).limit(50))
    return list(result.scalars().all())


@router.get("/policies", response_model=list[HealingPolicyOut])
async def list_policies(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(HealingPolicy).order_by(HealingPolicy.container_name))
    return list(result.scalars().all())


@router.put("/policies/{container_name}", response_model=HealingPolicyOut)
async def upsert_policy(
    container_name: str,
    payload: HealingPolicyUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(HealingPolicy).where(HealingPolicy.container_name == container_name))
    policy = result.scalar_one_or_none()
    if policy is None:
        policy = HealingPolicy(container_name=container_name, **payload.model_dump())
        db.add(policy)
    else:
        policy.auto_heal_enabled = payload.auto_heal_enabled
        policy.cooldown_seconds = payload.cooldown_seconds
        policy.max_restarts_per_hour = payload.max_restarts_per_hour
    await db.commit()
    await db.refresh(policy)
    return policy


@router.post("/incidents/{incident_id}/heal")
async def trigger_manual_heal(incident_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Incident).where(Incident.id == incident_id))
    incident = result.scalar_one_or_none()
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    ok, message = await evaluate_and_heal(
        db, incident,docker_client=get_docker_client(), triggered_by="OPERATOR", force_manual=True
    )
    await ws_manager.broadcast({"type": "INCIDENT_UPDATED", "incident_id": incident.id, "status": incident.status})
    return {"success": ok, "message": message, "status": incident.status}


@router.post("/simulate/incident", response_model=IncidentOut)
async def simulate_incident(payload: SimulateIncidentIn, db: AsyncSession = Depends(get_db)):
    """Trigger a realistic error incident to test AI diagnosis & auto-healing live."""
    fp = compute_fingerprint(payload.container_name, payload.log_text)
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)

    # BR-02: SHA-256 Deduplication Cache
    existing_res = await db.execute(
        select(Incident).where(Incident.fingerprint == fp, Incident.detected_at >= cutoff)
    )
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        existing.occurrence_count += 1
        await db.commit()
        await db.refresh(existing)
        return existing

    diagnosis = await analyze_log_with_ai(payload.container_name, payload.log_text)
    incident = Incident(
        fingerprint=fp,
        container_id=f"sim-{payload.container_name[:8]}",
        container_name=payload.container_name,
        image_name="sentinel-demo:latest",
        severity=diagnosis.severity,
        raw_log_snippet=payload.log_text,
        ai_diagnosis_json=diagnosis.model_dump(),
        status="OPEN",
    )
    db.add(incident)
    await db.commit()
    await db.refresh(incident)

    INCIDENTS_DETECTED.labels(container=payload.container_name, severity=diagnosis.severity).inc()
    await evaluate_and_heal(db, incident, triggered_by="AI_ENGINE", force_manual=False)
    await db.refresh(incident)

    await ws_manager.broadcast({"type": "NEW_INCIDENT", "incident_id": incident.id, "container": incident.container_name})
    return incident


@router.get("/audit-logs")
async def list_audit_logs(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(HealingAuditLog).order_by(desc(HealingAuditLog.executed_at)).limit(50))
    return list(result.scalars().all())

# @router.post("/containers/{container_name}/restart")
# async def restart_container(container_name: str):
#     client = get_docker_client()
#     if client is None:
#         raise HTTPException(status_code=503, detail="Docker daemon not reachable")
#     try:
#         container = client.containers.get(container_name)
#         container.restart(timeout=5)
#         return {"status": "restarted", "container": container_name}
#     except Exception as exc:
#         raise HTTPException(status_code=500, detail=str(exc))

@router.post("/containers/{container_name}/{action}")
async def container_action(container_name: str, action: str):
    if action not in {"restart", "pause", "unpause", "stop", "start"}:
        raise HTTPException(status_code=400, detail="Unsupported action")
    client = get_docker_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Docker daemon not reachable")
    try:
        container = client.containers.get(container_name)
        if action == "restart":
            container.restart(timeout=5)
        elif action == "pause":
            container.pause()
        elif action == "unpause":
            container.unpause()
        elif action == "stop":
            container.stop(timeout=5)
        elif action == "start":
            container.start()
        return {"status": action, "container": container_name}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/containers/{container_name}/logs")
async def get_container_logs(container_name: str, tail: int = 80):
    client = get_docker_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Docker daemon not reachable")
    try:
        container = client.containers.get(container_name)
        logs = container.logs(tail=tail, timestamps=True).decode("utf-8", errors="replace")
        return {"container": container_name, "logs": logs}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.post("/containers/{container_name}/analyze-logs")
async def analyze_container_logs(container_name: str):
    client = get_docker_client()
    if client is None:
        raise HTTPException(status_code=503, detail="Docker daemon not reachable")
    try:
        container = client.containers.get(container_name)
        logs = container.logs(tail=60).decode("utf-8", errors="replace")
        diagnosis = await analyze_log_with_ai(container_name, logs or "No logs available.")
        return {"container": container_name, "diagnosis": diagnosis}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

        