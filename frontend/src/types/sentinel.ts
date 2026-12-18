export interface RootCauseReport {
  error_category:
    | "DATABASE_CONNECTION"
    | "OUT_OF_MEMORY"
    | "UNHANDLED_EXCEPTION"
    | "TIMEOUT"
    | "DEPENDENCY_FAILURE";
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  summary: string;
  root_cause: string;
  suggested_fix: string;
  recommended_action:
    | "RESTART_CONTAINER"
    | "SCALE_MEMORY"
    | "INSPECT_CODE"
    | "NO_ACTION";
  confidence_score: number;
}

export interface Incident {
  id: string;
  fingerprint: string;
  container_id: string;
  container_name: string;
  image_name: string;
  severity: string;
  raw_log_snippet: string;
  ai_diagnosis_json: RootCauseReport;
  status: "OPEN" | "AUTO_HEALED" | "RESOLVED" | "CIRCUIT_OPEN" | string;
  occurrence_count: number;
  detected_at: string;
  resolved_at?: string | null;
  mttr_seconds?: number | null;
}

export interface HealingPolicy {
  container_name: string;
  auto_heal_enabled: boolean;
  cooldown_seconds: number;
  max_restarts_per_hour: number;
  updated_at: string;
}