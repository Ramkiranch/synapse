import type { RunClaim } from "@/lib/types";
import { ConfBar } from "../studio/conf-bar";

export function ConfidenceHeatmap({ claims }: { claims: RunClaim[] }) {
  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Per-claim confidence heatmap</div>
        <span className="text-muted font-mono text-[11px]">{claims.length} claims</span>
      </div>
      <div className="px-4.5 py-4">
        <div className="flex flex-col gap-1">
          {claims.map((c, i) => (
            <div
              key={i}
              className="grid grid-cols-[32px_1fr_auto] gap-3.5 items-center px-3 py-2.5 rounded border"
              style={{
                background: `rgba(214,226,58,${0.15 + c.confidence * 0.55})`,
                borderColor: "rgba(214,226,58,0.15)",
              }}
            >
              <div className="text-[11px] text-muted font-mono">
                {String(i + 1).padStart(2, "0")}
              </div>
              <div className="text-[12.5px] leading-snug">{c.text}</div>
              <div className="flex gap-2.5 items-center">
                <span className="font-mono text-[11px]">{Math.round(c.confidence * 100)}%</span>
                <ConfBar v={c.confidence} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3.5 flex items-center gap-2">
          <span className="text-muted font-mono text-[10px]">0%</span>
          <div
            className="flex-1 h-1.5 rounded-[3px]"
            style={{
              background:
                "linear-gradient(90deg, rgba(214,226,58,0.15), rgba(214,226,58,0.9))",
            }}
          />
          <span className="text-muted font-mono text-[10px]">100%</span>
        </div>
      </div>
    </div>
  );
}
