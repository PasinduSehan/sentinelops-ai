import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  fetchContainers,
  fetchIncidents,
  fetchPolicies,
  triggerManualHeal,
  updatePolicy,
  type ContainerInfo,
} from "./lib/api";
import type { HealingPolicy, Incident } from "./types/sentinel";
import { Sidebar } from "./components/Sidebar";
import { DashboardTab } from "./components/DashboardTab";
import { ContainersTab } from "./components/ContainersTab";
import { PoliciesTab } from "./components/PoliciesTab";

export default function App() {
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "containers" | "policies"
  >("dashboard");
  const [containers, setContainers] = useState<ContainerInfo[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [policies, setPolicies] = useState<HealingPolicy[]>([]);
  const [containerCount, setContainerCount] = useState(0);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    try {
      const [incData, polData, contData] = await Promise.all([
        fetchIncidents(),
        fetchPolicies(),
        fetchContainers(),
      ]);
      setIncidents(incData);
      setPolicies(polData);
      setContainers(contData.containers);
      setContainerCount(contData.count);
      if (incData.length > 0 && !selected) {
        setSelected(incData[0]);
      }
    } catch (err) {
      console.error("Backend sync error:", err);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(loadData);

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let isMounted = true;

    const connectWs = () => {
      ws = new WebSocket("ws://127.0.0.1:8000/ws/events");
      ws.onopen = () => {
        if (isMounted) setWsConnected(true);
      };
      ws.onclose = () => {
        if (!isMounted) return;
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connectWs, 3000);
      };
      ws.onmessage = () => loadData();
    };

    connectWs();

    return () => {
      isMounted = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const handleManualHeal = async (id: string) => {
    setLoading(true);
    try {
      await triggerManualHeal(id);
      await loadData();
    } finally {
      setLoading(false);
    }
  };

  const handleSavePolicy = async (
    containerName: string,
    enabled: boolean,
    cooldown: number,
    maxRestarts: number
  ) => {
    await updatePolicy(containerName, {
      auto_heal_enabled: enabled,
      cooldown_seconds: cooldown,
      max_restarts_per_hour: maxRestarts,
    });
    await loadData();
  };

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-[#E2E8F0] flex">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        wsConnected={wsConnected}
      />

      <main className="flex-1 p-6 overflow-y-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {activeTab === "dashboard"
                ? "Command Center Overview"
                : activeTab === "containers"
                ? "Live Docker Containers"
                : "Self-Healing Policy Manager"}
            </h2>
            <p className="text-sm text-slate-400">
              Real-time container log analysis, AI root-cause diagnosis, and
              circuit-breaker recovery
            </p>
          </div>
          <button
            onClick={loadData}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#131B2E] hover:bg-slate-800 border border-slate-700 text-sm transition"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </header>

        {activeTab === "dashboard" ? (
          <DashboardTab
            incidents={incidents}
            containers={containers}
            containerCount={containerCount}
            selected={selected}
            onSelect={setSelected}
            onManualHeal={handleManualHeal}
            loading={loading}
          />
        ) : activeTab === "containers" ? (
          <ContainersTab containers={containers} onRefresh={loadData} />
        ) : (
          <PoliciesTab
            policies={policies}
            containers={containers}
            onSavePolicy={handleSavePolicy}
          />
        )}
      </main>
    </div>
  );
}