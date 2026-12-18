import json
import time
from app.config import settings
from app.core.metrics import LLM_ANALYSIS_LATENCY
from app.schemas.contracts import RootCauseReport


def heuristic_fallback(container_name: str, raw_log: str) -> RootCauseReport:
    """Deterministic fallback when Gemini API key is unset or rate-limited."""
    lower = raw_log.lower()
    if "hikari" in lower or "connection pool" in lower or "database" in lower:
        return RootCauseReport(
            error_category="DATABASE_CONNECTION",
            severity="HIGH",
            summary="Database connection pool exhausted under load.",
            root_cause="Application threads timed out waiting for an available database connection.",
            suggested_fix="spring.datasource.hikari.maximum-pool-size=50\nspring.datasource.hikari.connection-timeout=30000",
            fix_commands=[
                f"docker logs --tail 50 {container_name}",
                f"docker restart {container_name}",
            ],
            recommended_action="RESTART_CONTAINER",
            confidence_score=0.89,
        )
    if "outofmemory" in lower or "oom" in lower:
        return RootCauseReport(
            error_category="OUT_OF_MEMORY",
            severity="CRITICAL",
            summary="Container ran out of allocated memory.",
            root_cause="Heap/RSS usage exceeded container memory limit.",
            suggested_fix="Increase container memory limit in docker-compose.yml (e.g., mem_limit: 1g) and inspect memory leaks.",
            fix_commands=[
                f"docker stats --no-stream {container_name}",
                f"docker restart {container_name}",
            ],
            recommended_action="SCALE_MEMORY",
            confidence_score=0.91,
        )
    if "timeout" in lower or "timed out" in lower:
        return RootCauseReport(
            error_category="TIMEOUT",
            severity="HIGH",
            summary="Upstream request timed out.",
            root_cause="Downstream dependency failed to respond within the configured SLA timeout.",
            suggested_fix="Add retry backoff policy and inspect downstream service latency.",
            fix_commands=[
                f"docker logs --tail 50 {container_name}",
                f"docker restart {container_name}",
            ],
            recommended_action="RESTART_CONTAINER",
            confidence_score=0.84,
        )
    return RootCauseReport(
        error_category="UNHANDLED_EXCEPTION",
        severity="MEDIUM",
        summary="Unhandled runtime exception detected in container logs.",
        root_cause="An uncaught exception interrupted the active request handler.",
        suggested_fix="Review the stack trace and add defensive error handling with structured logging.",
        fix_commands=[
            f"docker logs --tail 50 {container_name}",
            f"docker inspect {container_name} --format '{{{{.State.Status}}}}'",
        ],
        recommended_action="INSPECT_CODE",
        confidence_score=0.72,
    )


async def analyze_log_with_ai(container_name: str, raw_log: str) -> RootCauseReport:
    """Analyze a stack trace with Gemini structured JSON output, falling back gracefully."""
    if not settings.gemini_api_key:
        return heuristic_fallback(container_name, raw_log)

    start = time.perf_counter()
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.gemini_api_key)
        prompt = (
            f"You are an SRE root-cause analyzer. Diagnose this error from container '{container_name}'.\n"
            f"Return JSON matching the schema. Include 2 to 3 exact, copy-pasteable Docker/terminal "
            f"commands in 'fix_commands' using the actual container name '{container_name}'.\n\n"
            f"LOG:\n{raw_log[:3000]}"
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=RootCauseReport,
                temperature=0.1,
            ),
        )
        data = json.loads(response.text)
        return RootCauseReport.model_validate(data)
    except Exception:
        return heuristic_fallback(container_name, raw_log)
    finally:
        LLM_ANALYSIS_LATENCY.observe(time.perf_counter() - start)

        