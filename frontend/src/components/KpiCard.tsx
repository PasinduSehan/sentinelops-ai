export function KpiCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent: "emerald" | "coral" | "slate";
}) {
  const accentColor =
    accent === "emerald"
      ? "text-[#10B981]"
      : accent === "coral"
      ? "text-[#F43F5E]"
      : "text-white";
  return (
    <div className="rounded-xl bg-[#131B2E] border border-slate-800 p-5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className={`mt-2 text-2xl font-mono font-semibold ${accentColor}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-400">{sub}</p>
    </div>
  );
}