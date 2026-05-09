import type {
  AgentInfo,
  EvalResult,
  Run,
  RunListItem,
  RunSettings,
} from "./types";

// Hits Next.js rewrite (configured in next.config.mjs) → forwards to FastAPI.
const BASE = "/api";

async function jget<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} on ${path}`);
  return (await r.json()) as T;
}

async function jpost<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`${r.status} ${r.statusText}: ${txt}`);
  }
  return (await r.json()) as T;
}

export const api = {
  agents: () => jget<AgentInfo[]>("/agents"),
  sample: () => jget<{ text: string }>("/sample"),
  runs: () => jget<RunListItem[]>("/runs"),
  run: (id: string) => jget<Run>(`/runs/${id}`),
  evalFor: (id: string) => jget<EvalResult>(`/runs/${id}/eval`),
  createRun: (body: { input_kind: "text" | "url"; input_text: string; settings: RunSettings }) =>
    jpost<{ run_id: string }>("/runs", body),
  reEvaluate: (id: string) => jpost<{ ok: boolean }>(`/runs/${id}/eval`, {}),
  pdfUrl: (id: string) => `${BASE}/runs/${id}/pdf`,
  streamUrl: (id: string) => `${BASE}/runs/${id}/stream`,
};
