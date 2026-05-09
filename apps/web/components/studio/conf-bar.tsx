export function confBucket(v: number): "high" | "mid" | "low" {
  if (v >= 0.92) return "high";
  if (v >= 0.85) return "mid";
  return "low";
}

const COLOR = { high: "var(--accent)", mid: "#ffc85a", low: "var(--warn)" } as const;

export function ConfBar({ v }: { v: number }) {
  const bucket = confBucket(v);
  return (
    <span className="inline-flex gap-[2px]">
      {[0, 1, 2, 3, 4].map((i) => {
        const on = v * 5 > i;
        return (
          <span
            key={i}
            className="inline-block w-1 h-3 rounded-[1px]"
            style={{ background: on ? COLOR[bucket] : "var(--line)" }}
          />
        );
      })}
    </span>
  );
}
