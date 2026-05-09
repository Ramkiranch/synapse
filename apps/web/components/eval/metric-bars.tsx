import type { EvalMetric } from "@/lib/types";

export function MetricBars({ metrics }: { metrics: EvalMetric[] }) {
  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Per-metric breakdown</div>
        <span className="text-muted font-mono text-[11px]">vs target threshold</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line rounded-b-lg overflow-hidden">
        {metrics.map((m) => {
          const above = m.direction === "up" ? m.value >= m.target : m.value <= m.target;
          return (
            <div key={m.id} className="bg-surface px-5 py-4.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-semibold">{m.label}</div>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono text-[10.5px] uppercase border ${
                    above ? "border-ok/30 bg-ok/10 text-ok" : "border-warn/30 bg-warn/10 text-warn"
                  }`}
                >
                  {above ? "PASS" : "FAIL"}
                </span>
              </div>
              <div className="flex items-baseline gap-2 font-mono">
                <span className="font-serif text-[32px] font-medium leading-none">
                  {Math.round(m.value * 100)}
                </span>
                <span className="text-[11px] text-muted">/100</span>
                <span className="text-[10.5px] text-muted ml-auto">target {Math.round(m.target * 100)}</span>
              </div>
              <div className="relative h-1 bg-bg-2 rounded-[2px]">
                <div
                  className="absolute left-0 top-0 bottom-0 rounded-[2px]"
                  style={{
                    width: `${m.value * 100}%`,
                    background: above ? "var(--accent)" : "var(--warn)",
                  }}
                />
                <div
                  className="absolute -top-1 -bottom-1 w-px bg-muted"
                  style={{ left: `${m.target * 100}%` }}
                />
              </div>
              <div className="text-[11px] leading-snug text-muted">{m.explanation || ""}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
