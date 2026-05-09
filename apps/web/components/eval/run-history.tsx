import type { RunListItem } from "@/lib/types";

const COLS: [string, string][] = [
  ["faith", "FAITH"],
  ["concise", "CONC"],
  ["complete", "COMPL"],
  ["tone", "TONE"],
  ["halluc", "HALL"],
];

function fmt(time: string): string {
  const t = new Date(time).getTime();
  const diff = Date.now() - t;
  const m = Math.round(diff / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function RunHistory({ runs, currentId }: { runs: RunListItem[]; currentId: string }) {
  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Recent runs</div>
        <button className="text-accent font-mono text-[11.5px] uppercase tracking-[0.04em] hover:underline">
          View all →
        </button>
      </div>
      <div className="px-4.5 pt-2 pb-4.5">
        <div
          className="grid gap-3 py-2 text-[10.5px] text-muted border-b border-line-2 font-mono"
          style={{ gridTemplateColumns: "100px repeat(5, 1fr) 100px" }}
        >
          <div>Run</div>
          {COLS.map(([id, label]) => (
            <div key={id}>{label}</div>
          ))}
          <div></div>
        </div>
        {runs.map((r) => {
          const isCurrent = r.id === currentId;
          return (
            <div
              key={r.id}
              className={`grid gap-3 py-2.5 border-b border-line text-[12.5px] items-center ${
                isCurrent ? "rounded px-2" : ""
              }`}
              style={{
                gridTemplateColumns: "100px repeat(5, 1fr) 100px",
                background: isCurrent ? "rgba(214,226,58,0.18)" : undefined,
              }}
            >
              <div>
                <div className="font-mono">{r.id}</div>
                <div className="text-muted font-mono text-[10.5px]">{fmt(r.created_at)}</div>
              </div>
              {COLS.map(([id]) => {
                const v = r.metrics?.[id];
                return (
                  <div key={id} className="font-mono">
                    {v == null ? "—" : Math.round(v * 100)}
                  </div>
                );
              })}
              <div>
                {isCurrent && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10.5px] uppercase border border-accent bg-accent text-accent-ink">
                    CURRENT
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
