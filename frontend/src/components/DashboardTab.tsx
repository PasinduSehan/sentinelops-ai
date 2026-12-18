import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Incident } from "../types/sentinel";
import type { ContainerInfo } from "../lib/api";
import { KpiCard } from "./KpiCard";

interface DashboardTabProps {
  incidents: Incident[];
  containers: ContainerInfo[];
  containerCount: number;
  selected: Incident | null;
  onSelect: (inc: Incident) => void;
  onManualHeal: (id: string) => Promise<void>;
  loading: boolean;
}

export function DashboardTab({
  incidents,
  containers,
  containerCount,
  selected,
  onSelect,
  onManualHeal,
  loading,
}: DashboardTabProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const getFixCommands = (inc: Incident | null): string[] => {
    if (!inc) return [];
    const fromAi = (inc.ai_diagnosis_json as { fix_commands?: string[] })
      .fix_commands;
    if (Array.isArray(fromAi) && fromAi.length > 0) {
      return fromAi;
    }
    return [
      `docker logs --tail 50 ${inc.container_name}`,
      `docker restart ${inc.container_name}`,
      `docker stats --no-stream ${inc.container_name}`,
    ];
  };

  const exportPostMortem = (inc: Incident) => {
    const commands = getFixCommands(inc);
    const md = [
      `# Incident Post-Mortem: ${inc.container_name}`,
      ``,
      `- **Incident ID:** ${inc.id}`,
      `- **Container:** \`${inc.container_name}\` (\`${inc.image_name}\`)`,
      `- **Category:** ${inc.ai_diagnosis_json.error_category}`,
      `- **Severity:** ${inc.severity}`,
      `- **Status:** ${inc.status}`,
      `- **Detected At:** ${inc.detected_at}`,
      `- **Resolved At:** ${inc.resolved_at || "N/A"}`,
      `- **MTTR:** ${inc.mttr_seconds ? `${inc.mttr_seconds}s` : "N/A"}`,
      `- **Occurrences:** ${inc.occurrence_count}`,
      ``,
      `## Summary`,
      `${inc.ai_diagnosis_json.summary}`,
      ``,
      `## Root Cause`,
      `${inc.ai_diagnosis_json.root_cause}`,
      ``,
      `## Suggested Fix`,
      "```",
      `${inc.ai_diagnosis_json.suggested_fix}`,
      "```",
      ``,
      `## Diagnostic / Fix Commands`,
      ...(commands.length > 0
        ? commands.map((cmd) => `- \`${cmd}\``)
        : ["- No commands generated"]),
      ``,
      `## Raw Log Snippet`,
      "```text",
      `${inc.raw_log_snippet}`,
      "```",
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `post-mortem-${inc.container_name}-${inc.id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const anomalies = containers.filter((c) => {
    const memPct =
      c.mem_limit_mb > 0 ? (c.mem_usage_mb / c.mem_limit_mb) * 100 : 0;
    return c.cpu_percent >= 80 || memPct >= 85;
  });

  const filteredIncidents = incidents.filter((inc) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inc.container_name.toLowerCase().includes(q) ||
      inc.ai_diagnosis_json.error_category.toLowerCase().includes(q) ||
      inc.raw_log_snippet.toLowerCase().includes(q);
    const matchesSev =
      severityFilter === "ALL" || inc.severity === severityFilter;
    const matchesStatus =
      statusFilter === "ALL" || inc.status === statusFilter;
    return matchesSearch && matchesSev && matchesStatus;
  });

  const openCount = incidents.filter((i) => i.status === "OPEN").length;
  const healedCount = incidents.filter(
    (i) => i.status === "AUTO_HEALED" || i.status === "RESOLVED"
  ).length;
  const avgMttr =
    incidents.filter((i) => i.mttr_seconds).length > 0
      ? (
          incidents.reduce((acc, i) => acc + (i.mttr_seconds || 0), 0) /
          incidents.filter((i) => i.mttr_seconds).length
        ).toFixed(1)
      : "0.0";

  const rawTimeline = Object.values(
    incidents.reduce<
      Record<string, { time: string; errors: number; healed: number }>
    >((acc, inc) => {
      const date = new Date(inc.detected_at);
      const time = date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      if (!acc[time]) acc[time] = { time, errors: 0, healed: 0 };
      acc[time].errors += inc.occurrence_count;
      if (inc.status === "AUTO_HEALED" || inc.status === "RESOLVED") {
        acc[time].healed += 1;
      }
      return acc;
    }, {})
  ).sort((a, b) => a.time.localeCompare(b.time));

  const timelineData =
    rawTimeline.length === 1
      ? [{ time: "Start", errors: 0, healed: 0 }, ...rawTimeline]
      : rawTimeline;

  const fixCommands = getFixCommands(selected);

  return (
    <>
      {anomalies.length > 0 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-300 text-sm">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>
              <strong>Pre-Failure Warning:</strong>{" "}
              {anomalies
                .map((c) => {
                  const memPct =
                    c.mem_limit_mb > 0
                      ? Math.round((c.mem_usage_mb / c.mem_limit_mb) * 100)
                      : 0;
                  return `${c.name} (CPU ${c.cpu_percent}%, RAM ${memPct}%)`;
                })
                .join(" • ")}
            </span>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
            PREDICTIVE ALERT
          </span>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="MONITORED CONTAINERS"
          value={`${containerCount} Active`}
          sub="Live Docker Daemon"
          accent={containerCount > 0 ? "emerald" : "coral"}
        />
        <KpiCard
          label="ACTIVE INCIDENTS"
          value={`${openCount} Pending`}
          sub="Awaiting remediation"
          accent={openCount > 0 ? "coral" : "emerald"}
        />
        <KpiCard
          label="AUTO-HEALED / RESOLVED"
          value={`${healedCount}`}
          sub="Policy-verified actions"
          accent="emerald"
        />
        <KpiCard
          label="AVG. MTTR"
          value={`${avgMttr}s`}
          sub="Mean Time to Recovery"
          accent="slate"
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-[#131B2E] border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#10B981]" />
              Error Frequency & Automated Healing Timeline
            </h3>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2 w-2 rounded-full bg-[#F43F5E]" />
                Errors Detected
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                Auto-Healed
              </span>
            </div>
          </div>
          <div className="h-64">
            {timelineData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No incident timeline data yet. Monitoring live Docker containers...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="errGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="healGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B0F1A",
                      border: "1px solid #334155",
                      borderRadius: "8px",
                      color: "#E2E8F0",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="errors"
                    stroke="#F43F5E"
                    strokeWidth={2}
                    fill="url(#errGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="healed"
                    stroke="#10B981"
                    strokeWidth={2}
                    fill="url(#healGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-[#131B2E] border border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[#10B981]" />
                AI Root-Cause Diagnosis
              </h3>
              {selected && (
                <button
                  onClick={() => exportPostMortem(selected)}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  <Download className="h-3 w-3" />
                  Post-Mortem
                </button>
              )}
            </div>

            {selected ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/30">
                    {selected.ai_diagnosis_json.error_category}
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {Math.round(
                      selected.ai_diagnosis_json.confidence_score * 100
                    )}
                    % Confidence
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {selected.ai_diagnosis_json.root_cause}
                </p>

                <div className="rounded-lg bg-[#0B0F1A] border border-slate-800 p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400">
                      Suggested Fix
                    </span>
                    <button
                      onClick={() =>
                        copyText(
                          selected.ai_diagnosis_json.suggested_fix,
                          "fix"
                        )
                      }
                      className="flex items-center gap-1 text-xs text-[#10B981] hover:underline"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedKey === "fix" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="font-mono text-xs text-[#10B981] whitespace-pre-wrap">
                    {selected.ai_diagnosis_json.suggested_fix}
                  </pre>
                </div>

                {fixCommands.length > 0 && (
                  <div className="rounded-lg bg-[#0B0F1A] border border-slate-800 p-3 space-y-1.5">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                      Quick Terminal Commands
                    </span>
                    {fixCommands.map((cmd, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 bg-[#131B2E] px-2.5 py-1.5 rounded border border-slate-800"
                      >
                        <code className="font-mono text-[11px] text-slate-200 truncate">
                          {cmd}
                        </code>
                        <button
                          onClick={() => copyText(cmd, `cmd-${idx}`)}
                          className="shrink-0 text-[10px] text-[#10B981] hover:underline"
                        >
                          {copiedKey === `cmd-${idx}` ? "Copied" : "Copy"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Diagnosed incidents will appear here.
              </p>
            )}
          </div>

          {selected && selected.status === "OPEN" && (
            <button
              onClick={() => onManualHeal(selected.id)}
              disabled={loading}
              className="mt-4 w-full py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-[#0B0F1A] font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading ? "Healing..." : "Trigger Manual Heal Restart"}
            </button>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-[#131B2E] border border-slate-800 p-5">
          <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#F43F5E]" />
            Recent Incidents & Healing Log
          </h3>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <input
              type="text"
              placeholder="Search container, category, or log..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-[180px] rounded-lg bg-[#0B0F1A] border border-slate-700 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#10B981]"
            />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="rounded-lg bg-[#0B0F1A] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#10B981]"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg bg-[#0B0F1A] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#10B981]"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="AUTO_HEALED">AUTO_HEALED</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CIRCUIT_OPEN">CIRCUIT_OPEN</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-2.5 pr-4">Container</th>
                  <th className="pb-2.5 pr-4">Category</th>
                  <th className="pb-2.5 pr-4">Severity</th>
                  <th className="pb-2.5 pr-4">Status</th>
                  <th className="pb-2.5">Occurrences</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredIncidents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      {incidents.length === 0
                        ? "No incidents logged yet. Monitoring live Docker containers..."
                        : "No incidents match your search or filters."}
                    </td>
                  </tr>
                ) : (
                  filteredIncidents.map((inc) => (
                    <tr
                      key={inc.id}
                      onClick={() => onSelect(inc)}
                      className={`cursor-pointer transition ${
                        selected?.id === inc.id
                          ? "bg-[#0B0F1A]/80"
                          : "hover:bg-[#0B0F1A]/40"
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono text-xs text-white">
                        {inc.container_name}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                        {inc.ai_diagnosis_json.error_category}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#F43F5E]/15 text-[#F43F5E] border border-[#F43F5E]/30">
                          {inc.severity}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-mono text-xs px-2 py-0.5 rounded border ${
                            inc.status === "AUTO_HEALED" ||
                            inc.status === "RESOLVED"
                              ? "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                              : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                          }`}
                        >
                          {inc.status}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-xs text-slate-300">
                        x{inc.occurrence_count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl bg-[#131B2E] border border-slate-800 p-5 flex flex-col">
          <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#10B981]" />
            Live Container Log Terminal
          </h3>
          <div className="flex-1 rounded-lg bg-[#0B0F1A] border border-slate-800 p-3 font-mono text-xs leading-relaxed text-slate-300 overflow-y-auto max-h-64 space-y-1.5">
            <p className="text-slate-500">
              [system] Connected to SentinelOps log stream...
            </p>
            {selected ? (
              <>
                <p className="text-[#F43F5E]">
                  [{selected.container_name}] {selected.raw_log_snippet}
                </p>
                <p className="text-[#10B981]">
                  [sentinel-ai] Diagnosis: {selected.ai_diagnosis_json.summary}
                </p>
                <p className="text-slate-400">
                  [sentinel-healer] Status: {selected.status}
                </p>
              </>
            ) : (
              <p className="text-slate-500">
                Waiting for container error traces...
              </p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}