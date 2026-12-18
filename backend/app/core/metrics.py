from prometheus_client import Counter, Gauge, Histogram

INCIDENTS_DETECTED = Counter(
    "sentinelops_incidents_detected_total",
    "Total number of error incidents detected",
    ["container", "severity"],
)
AUTO_HEALS_TRIGGERED = Counter(
    "sentinelops_auto_heals_total",
    "Total number of automated container restarts executed",
    ["container", "outcome"],
)
LLM_ANALYSIS_LATENCY = Histogram(
    "sentinelops_llm_analysis_seconds",
    "Latency of AI root-cause analysis calls",
)
MONITORED_CONTAINERS = Gauge(
    "sentinelops_monitored_containers",
    "Number of currently active monitored containers",
)