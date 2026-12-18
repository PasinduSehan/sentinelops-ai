import pytest
from app.services.log_parser import compute_fingerprint, is_error_log
from app.services.ai_analyzer import heuristic_fallback
from app.services.self_healer import is_protected_container


def test_log_parser_filters_info_and_detects_error():
    assert is_error_log("INFO Incoming POST /v1/charge - 200 OK") is False
    assert is_error_log("ERROR HikariPool-1 - Connection timed out after 30005ms") is True


def test_fingerprint_normalizes_timestamps_and_durations():
    log_a = "2026-12-17T14:32:01Z ERROR HikariPool-1 timed out after 30001ms"
    log_b = "2026-12-17T14:39:55Z ERROR HikariPool-1 timed out after 30045ms"
    assert compute_fingerprint("payment-api", log_a) == compute_fingerprint("payment-api", log_b)


def test_heuristic_ai_fallback_classifies_db_error():
    report = heuristic_fallback("java.sql.SQLTransientConnectionException: Connection pool exhausted")
    assert report.error_category == "DATABASE_CONNECTION"
    assert report.severity == "HIGH"
    assert "hikari" in report.suggested_fix.lower()


def test_self_preservation_blocks_protected_containers():
    assert is_protected_container("sentinelops-backend") is True
    assert is_protected_container("grafana") is True
    assert is_protected_container("payment-api") is False