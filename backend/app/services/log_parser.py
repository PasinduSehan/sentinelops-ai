import hashlib
import re

ERROR_KEYWORDS = re.compile(
    r"\b(ERROR|CRITICAL|FATAL|Exception|Traceback|OutOfMemoryError|OOMKilled|500 Internal Server Error|Connection refused|timed out)\b",
    re.IGNORECASE,
)
TIMESTAMP_PATTERN = re.compile(r"\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b")
UUID_PATTERN = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I)
HEX_ADDR_PATTERN = re.compile(r"\b0x[0-9a-f]+\b", re.I)
NUMBER_PATTERN = re.compile(r"\b\d+ms\b")


def is_error_log(line: str) -> bool:
    """Ignore INFO/DEBUG noise and only flag actionable errors."""
    stripped = line.strip()
    if not stripped:
        return False
    if re.search(r"\b(INFO|DEBUG)\b", stripped) and not ERROR_KEYWORDS.search(stripped):
        return False
    return bool(ERROR_KEYWORDS.search(stripped))


def normalize_log_for_fingerprint(raw_log: str) -> str:
    """Strip volatile timestamps, UUIDs, memory addresses, and durations."""
    normalized = TIMESTAMP_PATTERN.sub("<TS>", raw_log)
    normalized = UUID_PATTERN.sub("<UUID>", normalized)
    normalized = HEX_ADDR_PATTERN.sub("<HEX>", normalized)
    normalized = NUMBER_PATTERN.sub("<MS>", normalized)
    normalized = re.sub(r"\s+", " ", normalized).strip().lower()
    return normalized


def compute_fingerprint(container_name: str, raw_log: str) -> str:
    canonical = f"{container_name}:{normalize_log_for_fingerprint(raw_log)}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

