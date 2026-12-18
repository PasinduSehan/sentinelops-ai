import type { HealingPolicy, Incident } from "../types/sentinel";

const API_BASE = "http://127.0.0.1:8000/api/v1";

export async function fetchIncidents(): Promise<Incident[]> {
  const res = await fetch(`${API_BASE}/incidents`);
  if (!res.ok) throw new Error("Failed to load incidents");
  return res.json();
}

export async function fetchPolicies(): Promise<HealingPolicy[]> {
  const res = await fetch(`${API_BASE}/policies`);
  if (!res.ok) throw new Error("Failed to load healing policies");
  return res.json();
}

export async function updatePolicy(
  containerName: string,
  payload: Omit<HealingPolicy, "container_name" | "updated_at">
): Promise<HealingPolicy> {
  const res = await fetch(`${API_BASE}/policies/${containerName}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update policy");
  return res.json();
}

export async function triggerManualHeal(incidentId: string) {
  const res = await fetch(`${API_BASE}/incidents/${incidentId}/heal`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Manual heal request failed");
  return res.json();
}

export async function simulateIncident(
  containerName: string,
  logText: string
): Promise<Incident> {
  const res = await fetch(`${API_BASE}/simulate/incident`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      container_name: containerName,
      log_text: logText,
    }),
  });
  if (!res.ok) throw new Error("Failed to simulate incident");
  return res.json();
}

export interface ContainerInfo {
  id: string;
  name: string;
  image: string;
  status: string;
  protected: boolean;
  cpu_percent: number;
  mem_usage_mb: number;
  mem_limit_mb: number;
}

export async function fetchContainers(): Promise<{
  count: number;
  containers: ContainerInfo[];
}> {
  const res = await fetch(`${API_BASE}/containers`);
  if (!res.ok) throw new Error("Failed to load containers");
  return res.json();
}

export async function restartContainer(containerName: string): Promise<{ status: string; container: string }> {
  const res = await fetch(`${API_BASE}/containers/${encodeURIComponent(containerName)}/restart`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to restart container");
  return res.json();
}

export async function performContainerAction(
  containerName: string,
  action: "restart" | "pause" | "unpause" | "stop" | "start"
): Promise<{ status: string; container: string }> {
  const res = await fetch(
    `${API_BASE}/containers/${encodeURIComponent(containerName)}/${action}`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error(`Failed to ${action} container`);
  return res.json();
}

export async function fetchContainerLogs(
  containerName: string,
  tail = 80
): Promise<{ container: string; logs: string }> {
  const res = await fetch(
    `${API_BASE}/containers/${encodeURIComponent(containerName)}/logs?tail=${tail}`
  );
  if (!res.ok) throw new Error("Failed to fetch container logs");
  return res.json();
}

export async function analyzeContainerLogs(containerName: string): Promise<{
  container: string;
  diagnosis: {
    error_category: string;
    severity: string;
    summary: string;
    root_cause: string;
    suggested_fix: string;
    fix_commands?: string[];
    confidence_score: number;
  };
}> {
  const res = await fetch(
    `${API_BASE}/containers/${encodeURIComponent(containerName)}/analyze-logs`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error("Failed to analyze logs");
  return res.json();
}

