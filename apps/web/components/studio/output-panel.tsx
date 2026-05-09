"use client";

import { ArrowRight, Check, Copy, FileText, RefreshCw } from "lucide-react";
import Link from "next/link";
import type { Run } from "@/lib/types";
import { ConfBar, confBucket } from "./conf-bar";

type Phase = "idle" | "running" | "done" | "error";

export function OutputPanel({
  phase,
  runId,
  runDetail,
  streamedSentences,
  onCopy,
  onRegen,
  onPdf,
}: {
  phase: Phase;
  runId: string | null;
  runDetail: Run | null;
  streamedSentences: string[];
  onCopy: () => void;
  onRegen: () => void;
  onPdf: () => void;
}) {
  if (phase === "idle") {
    return (
      <div className="bg-surface border border-line rounded-lg min-h-full">
        <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
          <div className="text-[13px] font-semibold">Summary</div>
          <span className="font-mono text-[10.5px] uppercase text-muted px-2 py-0.5 border border-line-2 rounded-full bg-surface-2">
            Empty
          </span>
        </div>
        <div className="py-20 px-6 flex flex-col items-center gap-3.5 text-muted">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <rect x="0.5" y="0.5" width="47" height="47" rx="4" stroke="#cfcdc2" strokeDasharray="4 4" />
            <path
              d="M14 24h20M14 18h20M14 30h12"
              stroke="#a4a8af"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <div>Run the pipeline to generate a summary</div>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="bg-surface border border-warn/40 rounded-lg p-6">
        <div className="font-semibold text-warn mb-2">Pipeline failed</div>
        <div className="text-muted text-sm">Try a different input or re-run.</div>
      </div>
    );
  }

  // Display: prefer the persisted final claims; fall back to live-streamed sentences while running.
  const finalClaims = runDetail?.claims ?? [];
  const showStreaming = phase === "running" || finalClaims.length === 0;

  const claims = showStreaming
    ? streamedSentences.map((text, i) => ({ index: i + 1, text, confidence: 1, sources: [] }))
    : finalClaims;

  return (
    <div className="bg-surface border border-line rounded-lg animate-fade-in">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">
          Summary
          {runDetail && (
            <span className="text-muted font-mono text-[11px] ml-2">
              {claims.length} bullets · {runDetail.summary.split(/\s+/).filter(Boolean).length} words
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={onCopy}
            className="p-2 text-text-2 border border-line rounded hover:border-line-2 hover:text-text hover:bg-surface-2"
            title="Copy"
          >
            <Copy size={14} />
          </button>
          <button
            onClick={onRegen}
            className="p-2 text-text-2 border border-line rounded hover:border-line-2 hover:text-text hover:bg-surface-2"
            title="Regenerate"
            disabled={phase === "running"}
          >
            <RefreshCw size={14} />
          </button>
          <button
            onClick={onPdf}
            disabled={phase !== "done"}
            className="flex items-center gap-2 bg-accent text-accent-ink rounded font-medium text-[13px] px-3 py-2 hover:bg-accent-d disabled:opacity-40"
          >
            <FileText size={14} />
            PDF
          </button>
        </div>
      </div>

      <div className="px-5 py-5">
        {runDetail && (
          <>
            <div className="grid grid-cols-3 gap-6 mb-5 text-[13px]">
              <div className="flex flex-col gap-1.5">
                <div className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-muted">
                  Subject
                </div>
                <div>{runDetail.subject || "—"}</div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-muted">
                  Outcome
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-[10.5px] uppercase border border-ok/30 bg-ok/10 text-ok">
                    <Check size={12} />
                    {runDetail.outcome || "—"}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-muted">
                  Sentiment
                </div>
                <div>{runDetail.sentiment || "—"}</div>
              </div>
            </div>
            <hr className="border-line" />
          </>
        )}

        <ol className="list-none pt-4.5 m-0 flex flex-col gap-3.5">
          {claims.map((c, i) => {
            const bucket = confBucket(c.confidence);
            return (
              <li
                key={i}
                className="grid grid-cols-[28px_1fr_auto] gap-3.5 items-start font-serif text-[16px] leading-[1.5] py-1.5 animate-fade-in"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <span className="text-dim text-[11px] pt-1 font-mono">{String(i + 1).padStart(2, "0")}</span>
                <span className={`${bucket === "mid" ? "conf-mid" : bucket === "low" ? "conf-low" : ""}`}>
                  {c.text}
                </span>
                <span className="text-[11px] text-muted flex items-center gap-2 pt-1 font-mono">
                  {phase === "done" && <ConfBar v={c.confidence} />}
                  {phase === "done" && `${Math.round(c.confidence * 100)}%`}
                </span>
              </li>
            );
          })}
        </ol>

        <hr className="border-line mt-4.5" />

        <div className="flex items-center justify-between pt-4 text-[12px]">
          <div className="flex gap-3.5 items-center">
            <span className="text-muted font-mono text-[10.5px]">CLAIM CONFIDENCE</span>
            <Legend swatch="bg-accent" label="high" />
            <Legend swatch="bg-[#ffc85a]" label="mid" />
            <Legend swatch="bg-warn" label="low" />
          </div>
          {runId && phase === "done" && (
            <Link
              href={`/eval/${runId}`}
              className="text-accent font-mono text-[11.5px] uppercase tracking-[0.04em] hover:underline flex items-center gap-1"
            >
              Open evaluation report
              <ArrowRight size={12} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex gap-1.5 items-center text-[11px] text-muted">
      <span className={`inline-block w-2.5 h-2.5 rounded-[2px] ${swatch}`} />
      {label}
    </span>
  );
}
