import { useState } from "react";
import { performContainerAction, type ContainerInfo } from "../lib/api";
import { LogModal } from "./LogModal";

interface ContainersTabProps {
  containers: ContainerInfo[];
  onRefresh: () => Promise<void>;
}

export function ContainersTab({ containers, onRefresh }: ContainersTabProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [logTarget, setLogTarget] = useState<string | null>(null);

  const handleAction = async (
    name: string,
    action: "restart" | "pause" | "unpause" | "stop" | "start"
  ) => {
    setBusy(`${name}-${action}`);
    try {
      await performContainerAction(name, action);
      await onRefresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-xl bg-[#131B2E] border border-slate-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-white">Running Docker Containers</h3>
        <span className="font-mono text-xs text-[#10B981]">
          {containers.length} Active
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="pb-2.5 pr-4">Container</th>
              <th className="pb-2.5 pr-4">Image</th>
              <th className="pb-2.5 pr-4">Status</th>
              <th className="pb-2.5 pr-4">CPU %</th>
              <th className="pb-2.5 pr-4">Memory</th>
              <th className="pb-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {containers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-400">
                  No running Docker containers found.
                </td>
              </tr>
            ) : (
              containers.map((c) => {
                const isPaused = c.status.toLowerCase() === "paused";
                return (
                  <tr key={c.id} className="hover:bg-[#0B0F1A]/40 transition">
                    <td className="py-3 pr-4 font-mono text-xs text-white">
                      {c.name}
                      {c.protected && (
                        <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          PROTECTED
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {c.image}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`font-mono text-xs px-2 py-0.5 rounded border ${
                          isPaused
                            ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                            : "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30"
                        }`}
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {c.cpu_percent}%
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {c.mem_usage_mb} MB
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => setLogTarget(c.name)}
                          className="text-xs px-2.5 py-1 rounded bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#10B981] border border-[#10B981]/30"
                        >
                          Logs
                        </button>
                        {isPaused ? (
                          <button
                            onClick={() => handleAction(c.name, "unpause")}
                            disabled={busy === `${c.name}-unpause` || c.protected}
                            className="text-xs px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 disabled:opacity-50"
                          >
                            Unpause
                          </button>
                        ) : (
                          <button
                            onClick={() => handleAction(c.name, "pause")}
                            disabled={busy === `${c.name}-pause` || c.protected}
                            className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50"
                          >
                            Pause
                          </button>
                        )}
                        <button
                          onClick={() => handleAction(c.name, "restart")}
                          disabled={busy === `${c.name}-restart` || c.protected}
                          className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-50"
                        >
                          {busy === `${c.name}-restart` ? "..." : "Restart"}
                        </button>
                        <button
                          onClick={() => handleAction(c.name, "stop")}
                          disabled={busy === `${c.name}-stop` || c.protected}
                          className="text-xs px-2.5 py-1 rounded bg-[#F43F5E]/15 hover:bg-[#F43F5E]/25 text-[#F43F5E] border border-[#F43F5E]/30 disabled:opacity-50"
                        >
                          Stop
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {logTarget && (
        <LogModal containerName={logTarget} onClose={() => setLogTarget(null)} />
      )}
    </section>
  );
}