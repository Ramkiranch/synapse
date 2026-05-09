"use client";

import { useState } from "react";
import type { AgentInfo, RunTrace } from "@/lib/types";

// Compute a deterministic "agreement" score between every pair of agents
// from their persisted output blobs. Cosine similarity on token overlap is
// cheap and gives a meaningful signal without another LLM call.
function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1.0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
}

function agentBag(traces: RunTrace[], agentId: string): Set<string> {
  const tr = traces.find((t) => t.agent_id === agentId);
  if (!tr) return new Set();
  return tokenize(JSON.stringify(tr.output));
}

export function AgreementMatrix({
  agents,
  traces,
}: {
  agents: AgentInfo[];
  traces: RunTrace[];
}) {
  const [hover, setHover] = useState<[number, number] | null>(null);
  const cellSize = 48;

  const bags = agents.map((a) => agentBag(traces, a.id));
  const matrix = bags.map((a) => bags.map((b) => jaccard(a, b)));

  const v = hover ? matrix[hover[0]][hover[1]] : null;

  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Agent agreement</div>
        <span className="text-muted font-mono text-[11px]">
          jaccard of intermediate outputs
        </span>
      </div>
      <div className="px-4.5 py-4">
        <div className="grid gap-6 lg:grid-cols-[1fr_200px] items-start">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `auto repeat(${agents.length}, ${cellSize}px)` }}
          >
            <div />
            {agents.map((a) => (
              <div key={a.id} className="text-center font-mono text-[10.5px] text-muted">
                {a.glyph}
              </div>
            ))}
            {agents.map((rowA, r) => (
              <div key={rowA.id} className="contents">
                <div className="flex gap-1.5 items-center pr-3 whitespace-nowrap text-[11px] font-mono text-muted">
                  <span
                    className="font-bold w-[22px] h-[22px] grid place-items-center rounded-[3px] text-[10px] flex-shrink-0 border"
                    style={{ color: rowA.color, borderColor: rowA.color }}
                  >
                    {rowA.glyph}
                  </span>
                  <span>{rowA.name}</span>
                </div>
                {agents.map((colA, c) => {
                  const value = matrix[r][c];
                  const isHover = hover && hover[0] === r && hover[1] === c;
                  return (
                    <div
                      key={colA.id}
                      onMouseEnter={() => setHover([r, c])}
                      onMouseLeave={() => setHover(null)}
                      className="rounded-[3px] grid place-items-center cursor-pointer transition-colors border"
                      style={{
                        width: cellSize,
                        height: 40,
                        background:
                          r === c
                            ? "var(--bg-2)"
                            : `rgba(214,226,58,${Math.max(0.15, (value - 0.7) * 2.5)})`,
                        borderColor: isHover ? "#7a8a0e" : "var(--line)",
                      }}
                    >
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: r === c ? "var(--dim)" : "var(--text)" }}
                      >
                        {r === c ? "—" : value.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="bg-bg-2 p-4 rounded border border-line min-h-[100px] flex flex-col gap-2">
            {hover ? (
              <>
                <div className="font-mono text-[11px] text-muted">
                  {agents[hover[0]].name} ↔ {agents[hover[1]].name}
                </div>
                <div className="font-mono text-[22px] text-accent">
                  {(v ?? 0).toFixed(2)}
                </div>
                <div className="text-[12px] text-muted">
                  {hover[0] === hover[1]
                    ? "Self-similarity"
                    : (v ?? 0) > 0.6
                    ? "Strong agreement"
                    : (v ?? 0) > 0.35
                    ? "Moderate agreement"
                    : "Notable divergence"}
                </div>
              </>
            ) : (
              <div className="text-muted">Hover a cell</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
