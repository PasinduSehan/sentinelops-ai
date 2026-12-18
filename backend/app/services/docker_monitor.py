import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

import docker
from docker.errors import DockerException
from sqlalchemy import select

from app.config import settings
from app.core.database import AsyncSessionLocal
from app.core.metrics import INCIDENTS_DETECTED, MONITORED_CONTAINERS
from app.core.ws_manager import ws_manager
from app.models.entities import Incident
from app.services.ai_analyzer import analyze_log_with_ai
from app.services.log_parser import compute_fingerprint, is_error_log
from app.services.self_healer import evaluate_and_heal, is_protected_container

logger = logging.getLogger("sentinelops.docker_monitor")

_docker_client: docker.DockerClient | None = None


def get_docker_client() -> docker.DockerClient | None:
    """Safely connect to the local Docker daemon (returns None if unavailable)."""
    global _docker_client
    if _docker_client is not None:
        return _docker_client
    try:
        client = docker.from_env()
        client.ping()
        _docker_client = client
        return _docker_client
    except DockerException as exc:
        logger.warning("Docker daemon not reachable: %s", exc)
        return None


def list_real_containers() -> list[dict[str, Any]]:
    """Return metadata and live CPU/RAM stats for all running Docker containers."""
    client = get_docker_client()
    if client is None:
        MONITORED_CONTAINERS.set(0)
        return []
    try:
        containers = client.containers.list()
        MONITORED_CONTAINERS.set(len(containers))
        result = []
        for c in containers:
            image_tag = c.image.tags[0] if c.image.tags else str(c.image.short_id)
            cpu_percent = 0.0
            mem_usage_mb = 0.0
            mem_limit_mb = 0.0
            try:
                stats = c.stats(stream=False)
                cpu_delta = (
                    stats["cpu_stats"]["cpu_usage"]["total_usage"]
                    - stats["precpu_stats"]["cpu_usage"]["total_usage"]
                )
                sys_delta = (
                    stats["cpu_stats"].get("system_cpu_usage", 0)
                    - stats["precpu_stats"].get("system_cpu_usage", 0)
                )
                online_cpus = stats["cpu_stats"].get("online_cpus", 1) or 1
                if sys_delta > 0 and cpu_delta > 0:
                    cpu_percent = round((cpu_delta / sys_delta) * online_cpus * 100.0, 2)

                mem_stats = stats.get("memory_stats", {})
                mem_usage_mb = round(mem_stats.get("usage", 0) / (1024 * 1024), 1)
                mem_limit_mb = round(mem_stats.get("limit", 0) / (1024 * 1024), 1)
            except Exception as stat_exc:
                logger.debug("Stats skipped for %s: %s", c.name, stat_exc)

            result.append(
                {
                    "id": c.short_id,
                    "name": c.name,
                    "image": image_tag,
                    "status": c.status,
                    "protected": is_protected_container(c.name),
                    "cpu_percent": cpu_percent,
                    "mem_usage_mb": mem_usage_mb,
                    "mem_limit_mb": mem_limit_mb,
                }
            )
        return result
    except DockerException as exc:
        logger.warning("Failed to list Docker containers: %s", exc)
        return []

async def process_error_log(container_id: str, container_name: str, image_name: str, raw_log: str) -> None:
    """Run deduplication, AI diagnosis, self-healing, and WebSocket broadcast."""
    fp = compute_fingerprint(container_name, raw_log)
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=settings.fingerprint_cache_minutes)

    async with AsyncSessionLocal() as db:
        existing_res = await db.execute(
            select(Incident).where(Incident.fingerprint == fp, Incident.detected_at >= cutoff)
        )
        existing = existing_res.scalar_one_or_none()
        if existing is not None:
            existing.occurrence_count += 1
            await db.commit()
            await ws_manager.broadcast(
                {
                    "type": "INCIDENT_UPDATED",
                    "incident_id": existing.id,
                    "container": container_name,
                    "occurrence_count": existing.occurrence_count,
                }
            )
            return

        diagnosis = await analyze_log_with_ai(container_name, raw_log)
        incident = Incident(
            fingerprint=fp,
            container_id=container_id,
            container_name=container_name,
            image_name=image_name,
            severity=diagnosis.severity,
            raw_log_snippet=raw_log[:2000],
            ai_diagnosis_json=diagnosis.model_dump(),
            status="OPEN",
        )
        db.add(incident)
        await db.commit()
        await db.refresh(incident)

        INCIDENTS_DETECTED.labels(container=container_name, severity=diagnosis.severity).inc()

        # Attempt real Docker container restart if policy allows
        client = get_docker_client()
        await evaluate_and_heal(
            db,
            incident,
            docker_client=client,
            triggered_by="AI_ENGINE",
            force_manual=False,
        )
        await db.refresh(incident)

        await ws_manager.broadcast(
            {
                "type": "NEW_INCIDENT",
                "incident_id": incident.id,
                "container": container_name,
                "status": incident.status,
            }
        )


async def monitor_containers_loop(poll_seconds: int = 10) -> None:
    """Continuously poll running containers for recent error logs."""
    logger.info("Starting real-time Docker monitor loop (poll=%ss)", poll_seconds)
    last_check = int(datetime.now(timezone.utc).timestamp())

    while True:
        client = get_docker_client()
        now_ts = int(datetime.now(timezone.utc).timestamp())

        if client is not None:
            try:
                containers = client.containers.list()
                MONITORED_CONTAINERS.set(len(containers))

                for c in containers:
                    if is_protected_container(c.name):
                        continue
                    try:
                        raw_bytes = c.logs(since=last_check, until=now_ts, stdout=True, stderr=True)
                        text = raw_bytes.decode("utf-8", errors="ignore").strip()
                        if not text:
                            continue

                        error_lines = [line for line in text.splitlines() if is_error_log(line)]
                        if error_lines:
                            image_tag = c.image.tags[0] if c.image.tags else str(c.image.short_id)
                            await process_error_log(
                                container_id=c.short_id,
                                container_name=c.name,
                                image_name=image_tag,
                                raw_log="\n".join(error_lines[-20:]),
                            )
                    except DockerException as inner_exc:
                        logger.debug("Log read skipped for %s: %s", c.name, inner_exc)
            except DockerException as exc:
                logger.warning("Docker polling error: %s", exc)

        last_check = now_ts
        await asyncio.sleep(poll_seconds)

        