import { useState } from "react";
import { Plus, Sliders } from "lucide-react";
import type { HealingPolicy } from "../types/sentinel";
import type { ContainerInfo } from "../lib/api";

interface PoliciesTabProps {
  policies: HealingPolicy[];
  containers: ContainerInfo[];
  onSavePolicy: (
    containerName: string,
    enabled: boolean,
    cooldown: number,
    maxRestarts: number
  ) => Promise<void>;
}

export function PoliciesTab({
  policies,
  containers,
  onSavePolicy,
}: PoliciesTabProps) {
  const [selectedContainer, setSelectedContainer] = useState(
    containers[0]?.name || ""
  );
  const [cooldown, setCooldown] = useState(120);
  const [maxRestarts, setMaxRestarts] = useState(3);
  const [saving, setSaving] = useState(false);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedContainer || containers[0]?.name;
    if (!target) return;
    setSaving(true);
    try {
      await onSavePolicy(target, true, cooldown, maxRestarts);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add / Update Policy Form */}
      <form
        onSubmit={handleAddRule}
        className="rounded-xl bg-[#131B2E] border border-slate-800 p-5"
      >
        <h3 className="font-semibold text-white flex items-center gap-2 mb-4">
          <Plus className="h-4 w-4 text-[#10B981]" />
          Add or Update Auto-Heal Rule
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Target Container
            </label>
            <select
              value={selectedContainer || containers[0]?.name || ""}
              onChange={(e) => setSelectedContainer(e.target.value)}
              className="w-full rounded-lg bg-[#0B0F1A] border border-slate-700 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#10B981]"
            >
              {containers.length === 0 ? (
                <option value="">No containers running</option>
              ) : (
                containers.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Cooldown (seconds)
            </label>
            <input
              type="number"
              min={10}
              max={3600}
              value={cooldown}
              onChange={(e) => setCooldown(Number(e.target.value))}
              className="w-full rounded-lg bg-[#0B0F1A] border border-slate-700 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#10B981]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Max Restarts / Hr
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxRestarts}
              onChange={(e) => setMaxRestarts(Number(e.target.value))}
              className="w-full rounded-lg bg-[#0B0F1A] border border-slate-700 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#10B981]"
            />
          </div>
          <button
            type="submit"
            disabled={saving || containers.length === 0}
            className="w-full py-2 px-4 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-[#0B0F1A] font-semibold text-sm transition"
          >
            {saving ? "Saving..." : "Save & Enable Rule"}
          </button>
        </div>
      </form>

      {/* Policies Table */}
      <section className="rounded-xl bg-[#131B2E] border border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#10B981]" />
            Active Auto-Heal Policies
          </h3>
          <span className="font-mono text-xs text-slate-400">
            {policies.length} Configured
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="pb-2.5 pr-4">Container Name</th>
                <th className="pb-2.5 pr-4">Auto-Heal</th>
                <th className="pb-2.5 pr-4">Cooldown</th>
                <th className="pb-2.5 pr-4">Max Restarts / Hr</th>
                <th className="pb-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {policies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No policies configured yet. Use the form above to add one.
                  </td>
                </tr>
              ) : (
                policies.map((p) => (
                  <tr key={p.container_name}>
                    <td className="py-3 pr-4 font-mono text-white">
                      {p.container_name}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`font-mono text-xs px-2 py-0.5 rounded border ${
                          p.auto_heal_enabled
                            ? "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                        }`}
                      >
                        {p.auto_heal_enabled ? "ENABLED" : "DISABLED"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {p.cooldown_seconds}s
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {p.max_restarts_per_hour}
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() =>
                          onSavePolicy(
                            p.container_name,
                            !p.auto_heal_enabled,
                            p.cooldown_seconds,
                            p.max_restarts_per_hour
                          )
                        }
                        className="text-xs px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white"
                      >
                        {p.auto_heal_enabled ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

