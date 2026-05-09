"use client";

import { useState } from "react";
import type { RunClaim, RunSpan } from "@/lib/types";

export function DiffView({ spans, claims }: { spans: RunSpan[]; claims: RunClaim[] }) {
  const [active, setActive] = useState<number>(0);

  const linkedSpanIds = new Set(claims[active]?.sources ?? []);

  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Source ↔ summary alignment</div>
        <div className="text-muted font-mono text-[11px]">click a claim to highlight evidence</div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-line">
        {/* Left: source spans */}
        <div className="bg-surface px-5 pt-4.5 pb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
              <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
              Source spans
            </span>
            <span className="text-muted font-mono text-[11px]">{spans.length} extracted</span>
          </div>
          <div className="flex flex-col gap-1.5 max-h-[420px] overflow-y-auto pr-1">
            {spans.map((sp) => {
              const linked = linkedSpanIds.has(sp.index);
              const unused = !sp.used;
              return (
                <div
                  key={sp.id}
                  className={`grid grid-cols-[38px_1fr_auto] gap-3 items-start px-3 py-2.5 rounded border font-serif text-[13.5px] leading-snug transition-colors ${
                    linked
                      ? "border-accent text-text"
                      : unused
                      ? "border-line border-dashed bg-bg-2 opacity-50"
                      : "border-line bg-bg-2"
                  }`}
                  style={
                    linked ? { background: "rgba(214,226,58,0.22)" } : undefined
                  }
                >
                  <span
                    className={`font-mono text-[10.5px] pt-0.5 ${
                      linked ? "text-accent" : "text-dim"
                    }`}
                  >
                    S{String(sp.index).padStart(2, "0")}
                  </span>
                  <span>"{sp.text}"</span>
                  {unused && (
                    <span className="px-1.5 py-px rounded-full font-mono text-[9.5px] uppercase border border-warn/30 bg-warn/10 text-warn">
                      unused
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: summary claims */}
        <div className="bg-surface px-5 pt-4.5 pb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
              <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
              Summary claims
            </span>
            <span className="text-muted font-mono text-[11px]">{claims.length} sentences</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {claims.map((c, i) => {
              const isActive = active === i;
              return (
                <div
                  key={i}
                  onClick={() => setActive(i)}
                  className={`grid grid-cols-[38px_1fr_auto] gap-3 items-start px-3 py-2.5 rounded border text-[12.5px] leading-snug cursor-pointer transition-colors ${
                    isActive ? "border-accent" : "border-line bg-bg-2 hover:border-line-2"
                  }`}
                  style={
                    isActive ? { background: "rgba(214,226,58,0.22)" } : undefined
                  }
                >
                  <span
                    className={`font-mono text-[10.5px] pt-0.5 ${
                      isActive ? "text-accent" : "text-dim"
                    }`}
                  >
                    C{String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{c.text}</span>
                  <span className="font-mono text-[10.5px] text-muted pt-0.5">
                    {c.sources.map((id) => `S${String(id).padStart(2, "0")}`).join(" ")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
