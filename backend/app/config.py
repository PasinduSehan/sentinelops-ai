from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "SentinelOps AI"
    app_version: str = "1.0.0"
    database_url: str = "sqlite+aiosqlite:///./sentinelops.db"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    # Guardrails & Reliability Rules
    default_cooldown_seconds: int = 120
    default_max_restarts_per_hour: int = 3
    fingerprint_cache_minutes: int = 10
    excluded_containers: list[str] = [
        "sentinelops-backend",
        "sentinelops-frontend",
        "prometheus",
        "grafana",
    ]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()