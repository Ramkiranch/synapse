import { notFound } from "next/navigation";
import { TopBar } from "@/components/topbar";
import { EvalClient } from "./eval-client";
import type { AgentInfo, EvalResult, Run, RunListItem } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function fetchJson<T>(path: string): Promise<T | null> {
  const r = await fetch(`${API_BASE}${path}`, { cache: "no-store" }).catch(() => null);
  if (!r || !r.ok) return null;
  return (await r.json()) as T;
}

export default async function EvalPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const { runId } = await params;

  const [run, evalData, runs, agents] = await Promise.all([
    fetchJson<Run>(`/api/runs/${runId}`),
    fetchJson<EvalResult>(`/api/runs/${runId}/eval`),
    fetchJson<RunListItem[]>(`/api/runs?limit=10`),
    fetchJson<AgentInfo[]>(`/api/agents`),
  ]);

  if (!run) notFound();

  return (
    <>
      <TopBar runId={runId} />
      <EvalClient
        run={run}
        initialEval={evalData}
        runs={runs ?? []}
        agents={agents ?? []}
      />
    </>
  );
}
