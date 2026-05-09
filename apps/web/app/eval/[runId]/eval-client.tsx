"use client";

import { ArrowLeft, Download, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AgreementMatrix } from "@/components/eval/agreement-matrix";
import { ConfidenceHeatmap } from "@/components/eval/confidence-heatmap";
import { DiffView } from "@/components/eval/diff-view";
import { MetricBars } from "@/components/eval/metric-bars";
import { Radar } from "@/components/eval/radar";
import { RunHistory } from "@/components/eval/run-history";
import { ScoreHero } from "@/components/eval/score-hero";
import { api } from "@/lib/api";
import { useEvalStream } from "@/lib/sse";
import type {
  AgentInfo,
  EvalMetric,
  EvalResult,
  Run,
  RunListItem,
} from "@/lib/types";

export function EvalClient({
  run,
  initialEval,
  runs,
  agents,
}: {
  run: Run;
  initialEval: EvalResult | null;
  runs: RunListItem[];
  agents: AgentInfo[];
}) {
  const [evalData, setEvalData] = useState<EvalResult | null>(initialEval);
  const [reEvalRunId, setReEvalRunId] = useState<string | null>(null);
  const stream = useEvalStream(reEvalRunId);
  const [toast, setToast] = useState<string | null>(null);

  // Apply streaming metric updates as they arrive.
  useEffect(() => {
    if (!reEvalRunId) return;
    const merged = mergeStreamedMetrics(evalData, stream.metrics);
    if (merged) setEvalData(merged);
    if (stream.done && stream.overallScore !== null) {
      api.evalFor(reEvalRunId).then(setEvalData);
      setReEvalRunId(null);
      setToast(`Re-evaluation complete · score ${stream.overallScore}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream.done, JSON.stringify(stream.metrics)]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const metrics: EvalMetric[] = evalData?.metrics ?? [];
  const score = evalData?.overall_score ?? run.overall_score;

  // delta vs the second-most-recent run
  const delta = useMemo(() => {
    if (!score || runs.length < 2) return null;
    const prev = runs.find((r) => r.id !== run.id);
    if (!prev) return null;
    // Estimate prev overall as the avg of its metrics for parity with current.
    const vs = Object.values(prev.metrics ?? {});
    if (!vs.length) return null;
    const prevScore = Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 100);
    return score - prevScore;
  }, [score, runs, run.id]);

  const handleReEval = async () => {
    try {
      await api.reEvaluate(run.id);
      setReEvalRunId(run.id);
      setToast("Re-evaluation started…");
    } catch (e) {
      setToast(`Failed: ${(e as Error).message}`);
    }
  };

  return (
    <main className="px-8 pt-6 pb-15 max-w-studio mx-auto">
      <div className="flex items-end justify-between mb-7 gap-6 flex-wrap">
        <div>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
            <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
            Evaluation report
          </div>
          <h1 className="font-serif font-medium text-[32px] leading-tight tracking-[-0.01em] my-1.5 text-text">
            Run {run.id} · accuracy breakdown
          </h1>
          <div className="text-muted">
            Source:{" "}
            <span className="font-mono">{run.input_kind}</span> ·{" "}
            summarized to {run.claims.length} bullets ·{" "}
            evaluated by {metrics.length || 6} metric agents
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 px-3.5 py-2 text-text-2 border border-line rounded text-[13px] font-medium hover:border-line-2 hover:text-text hover:bg-surface-2"
          >
            <ArrowLeft size={14} />
            Back to Studio
          </Link>
          <a
            href={`/api/runs/${run.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3.5 py-2 text-text-2 border border-line rounded text-[13px] font-medium hover:border-line-2 hover:text-text hover:bg-surface-2"
          >
            <Download size={14} />
            Export report
          </a>
          <button
            onClick={handleReEval}
            disabled={!!reEvalRunId}
            className="flex items-center gap-2 bg-accent text-accent-ink rounded font-medium text-[13px] px-3.5 py-2 hover:bg-accent-d disabled:opacity-50"
          >
            <RefreshCw size={14} className={reEvalRunId ? "animate-spin" : ""} />
            {reEvalRunId ? "Re-evaluating…" : "Re-evaluate"}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <ScoreHero score={score} metrics={metrics} delta={delta} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Radar metrics={metrics} />
          <ConfidenceHeatmap claims={run.claims} />
        </div>

        <MetricBars metrics={metrics} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <AgreementMatrix agents={agents} traces={run.traces} />
          <RunHistory runs={runs} currentId={run.id} />
        </div>

        <DiffView spans={run.spans} claims={run.claims} />
      </div>

      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 px-4 py-2.5 bg-surface border border-accent rounded text-text text-[13px] flex items-center gap-2.5 shadow-lg z-50 animate-fade-in">
          {toast}
        </div>
      )}
    </main>
  );
}

function mergeStreamedMetrics(
  base: EvalResult | null,
  streamed: Record<string, { value: number; explanation: string; target: number; direction: "up" | "down"; label: string }>
): EvalResult | null {
  if (Object.keys(streamed).length === 0) return base;
  const map = new Map<string, EvalMetric>();
  for (const m of base?.metrics ?? []) map.set(m.id, m);
  for (const [id, s] of Object.entries(streamed)) {
    map.set(id, {
      id,
      label: s.label,
      value: s.value,
      target: s.target,
      direction: s.direction,
      explanation: s.explanation,
    });
  }
  return {
    run_id: base?.run_id ?? "",
    overall_score: base?.overall_score ?? 0,
    metrics: Array.from(map.values()),
  };
}
