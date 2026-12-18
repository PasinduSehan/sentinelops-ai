import { LayoutDashboard, Server, Shield, Sliders } from "lucide-react";

interface SidebarProps {
  activeTab: "dashboard" | "containers" | "policies";
  setActiveTab: (tab: "dashboard" | "containers" | "policies") => void;
  wsConnected: boolean;
}

export function Sidebar({ activeTab, setActiveTab, wsConnected }: SidebarProps) {
  return (
    <aside className="w-60 shrink-0 border-r border-slate-800/80 bg-[#0B0F1A] p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2.5 mb-8">
          <div className="h-9 w-9 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center">
            <Shield className="h-5 w-5 text-[#10B981]" />
          </div>
          <div>
            <h1 className="font-semibold text-base tracking-tight text-white">
              SentinelOps AI
            </h1>
            <p className="text-[11px] text-slate-400">Self-Healing Monitor</p>
          </div>
        </div>

        <nav className="space-y-1.5">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "dashboard"
                ? "bg-[#131B2E] text-white border border-slate-700/70"
                : "text-slate-400 hover:text-white hover:bg-[#131B2E]/50"
            }`}
          >
            <LayoutDashboard className="h-4 w-4 text-[#10B981]" />
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab("containers")}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "containers"
                ? "bg-[#131B2E] text-white border border-slate-700/70"
                : "text-slate-400 hover:text-white hover:bg-[#131B2E]/50"
            }`}
          >
            <Server className="h-4 w-4 text-slate-400" />
            Live Containers
          </button>
          <button
            onClick={() => setActiveTab("policies")}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === "policies"
                ? "bg-[#131B2E] text-white border border-slate-700/70"
                : "text-slate-400 hover:text-white hover:bg-[#131B2E]/50"
            }`}
          >
            <Sliders className="h-4 w-4 text-slate-400" />
            Self-Healing Policies
          </button>
        </nav>
      </div>

      <div className="rounded-lg bg-[#131B2E] border border-slate-800 p-3 text-xs">
        <div className="flex items-center justify-between text-slate-400">
          <span>Agent</span>
          <span className="font-mono text-[#10B981]">v1.0.0</span>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-slate-300">
          <span
            className={`h-2 w-2 rounded-full ${
              wsConnected ? "bg-[#10B981]" : "bg-[#F43F5E]"
            }`}
          />
          {wsConnected ? "WS Live Stream Active" : "WS Disconnected"}
        </div>
      </div>
    </aside>
  );
}