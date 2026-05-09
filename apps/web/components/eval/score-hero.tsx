import { Check } from "lucide-react";
import type { EvalMetric } from "@/lib/types";

export function ScoreHero({
  score,
  metrics,
  delta,
}: {
  score: number | null;
  metrics: EvalMetric[];
  delta: number | null;
}) {
  const upMetrics = metrics.filter((m) => m.id !== "halluc");
  const aboveTarget = score !== null && score >= 80;

  return (
    <div className="bg-surface border border-line rounded-lg p-7">
      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-8 items-center">
        <div>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
            <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
            Overall accuracy
          </div>
          <div className="flex items-baseline gap-1.5 mt-2 mb-3">
            <span className="font-serif text-[96px] font-medium leading-none tracking-[-0.04em] text-accent">
              {score === null ? "—" : score}
            </span>
            <span className="text-muted font-mono text-base">/100</span>
          </div>
          <div className="flex gap-3 items-center flex-wrap">
            {aboveTarget && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10.5px] uppercase border border-ok/30 bg-ok/10 text-ok">
                <Check size={12} />
                Above target
              </span>
            )}
            {delta !== null && (
              <span className="text-muted font-mono">
                {delta >= 0 ? `+${delta}` : delta} vs last run
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {upMetrics.map((m) => (
            <div key={m.id} className="grid grid-cols-[130px_1fr_40px] gap-3.5 items-center">
              <div className="text-[12px] text-text-2">{m.label}</div>
              <div className="relative h-1.5 bg-bg-2 rounded-[3px] overflow-hidden">
                <div
                  className="absolute -top-0.5 -bottom-0.5 w-px bg-muted"
                  style={{ left: `${m.target * 100}%` }}
                />
                <div
                  className="absolute left-0 top-0 bottom-0 bg-accent"
                  style={{ width: `${m.value * 100}%` }}
                />
              </div>
              <div className="text-[12px] text-text text-right font-mono">
                {Math.round(m.value * 100)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
