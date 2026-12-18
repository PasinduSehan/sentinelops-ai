import { useEffect, useState } from "react";
import { Sparkles, Terminal, X } from "lucide-react";
import { analyzeContainerLogs, fetchContainerLogs } from "../lib/api";

interface LogModalProps {
  containerName: string;
  onClose: () => void;
}

export function LogModal({ containerName, onClose }: LogModalProps) {
  const [logs, setLogs] = useState("Loading logs...");
  const [analyzing, setAnalyzing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<{
    error_category: string;
    severity: string;
    summary: string;
    root_cause: string;
    suggested_fix: string;
    fix_commands?: string[];
    confidence_score: number;
  } | null>(null);

  useEffect(() => {
    fetchContainerLogs(containerName, 80)
      .then((res) => setLogs(res.logs || "No logs available."))
      .catch((err) => setLogs(`Failed to load logs: ${err.message}`));
  }, [containerName]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await analyzeContainerLogs(containerName);
      setDiagnosis(res.diagnosis);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl bg-[#131B2E] border border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Terminal className="h-4 w-4 text-[#10B981]" />
            Live Logs: <span className="font-mono text-[#10B981]">{containerName}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0B0F1A] text-xs font-semibold disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzing ? "Analyzing..." : "Analyze with AI"}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {diagnosis && (
            <div className="rounded-lg bg-[#0B0F1A] border border-[#10B981]/40 p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#10B981]/15 text-[#10B981]">
                  {diagnosis.error_category}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {Math.round(diagnosis.confidence_score * 100)}% Confidence
                </span>
              </div>
              <p className="text-white font-medium">{diagnosis.summary}</p>
              <p className="text-slate-300 text-xs">{diagnosis.root_cause}</p>
              <pre className="font-mono text-xs text-[#10B981] whitespace-pre-wrap pt-1">
                {diagnosis.suggested_fix}
              </pre>
            </div>
          )}

          <pre className="rounded-lg bg-[#0B0F1A] border border-slate-800 p-4 font-mono text-xs text-slate-300 overflow-x-auto whitespace-pre-wrap max-h-96">
            {logs}
          </pre>
        </div>
      </div>
    </div>
  );
}