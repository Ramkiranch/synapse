import type { EvalMetric } from "@/lib/types";

export function Radar({ metrics }: { metrics: EvalMetric[] }) {
  const axes = metrics.filter((m) => m.id !== "halluc");
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const r = 105;
  const angle = (i: number) => (Math.PI * 2 * i) / Math.max(axes.length, 1) - Math.PI / 2;
  const point = (i: number, val: number) =>
    [cx + Math.cos(angle(i)) * r * val, cy + Math.sin(angle(i)) * r * val] as const;

  const valuePath = axes.length
    ? axes.map((m, i) => point(i, m.value)).map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ") + " Z"
    : "";
  const targetPath = axes.length
    ? axes.map((m, i) => point(i, m.target)).map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ") + " Z"
    : "";

  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Multi-metric radar</div>
        <div className="flex gap-3 text-[11.5px]">
          <span className="inline-flex gap-1.5 items-center text-muted">
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-accent" />
            current
          </span>
          <span className="inline-flex gap-1.5 items-center text-muted">
            <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-transparent border border-dashed border-muted" />
            target
          </span>
        </div>
      </div>
      <div className="grid place-items-center p-6">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {[0.25, 0.5, 0.75, 1.0].map((rr, i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r * rr}
              fill="none"
              stroke="#d4d2c8"
              strokeDasharray={i === 3 ? "" : "2 4"}
            />
          ))}
          {axes.map((_m, i) => {
            const [x, y] = point(i, 1);
            return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#d4d2c8" />;
          })}
          {targetPath && <path d={targetPath} fill="none" stroke="#7d8590" strokeDasharray="3 3" />}
          {valuePath && (
            <path
              d={valuePath}
              fill="rgba(214,226,58,0.4)"
              stroke="#7a8a0e"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
          {axes.map((m, i) => {
            const [x, y] = point(i, m.value);
            return <circle key={i} cx={x} cy={y} r={3} fill="#7a8a0e" />;
          })}
          {axes.map((m, i) => {
            const [x, y] = point(i, 1.18);
            return (
              <text
                key={i}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.5"
                fill="#6b7079"
                fontFamily="var(--font-jetbrains-mono)"
                style={{ letterSpacing: "0.04em" }}
              >
                {m.label.toUpperCase()}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
