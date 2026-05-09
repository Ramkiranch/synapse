export type AgentInfo = {
  id: string;
  name: string;
  role: string;
  glyph: string;
  color: string;
};

export type RunSettings = {
  length: "short" | "medium" | "long";
  style: "bullets" | "prose" | "exec" | "tldr";
  audience: "qa" | "mgr" | "research";
};

export type RunSpan = {
  id: number;
  index: number;
  text: string;
  used: boolean;
};

export type RunClaim = {
  index: number;
  text: string;
  confidence: number;
  sources: number[];
};

export type RunTrace = {
  agent_id: string;
  status_message: string;
  duration_ms: number;
  output: Record<string, unknown>;
};

export type Run = {
  id: string;
  created_at: string;
  status: "queued" | "running" | "done" | "failed";
  input_kind: "text" | "url";
  input_text: string;
  settings: RunSettings;
  subject: string;
  outcome: string;
  sentiment: string;
  summary: string;
  overall_score: number | null;
  spans: RunSpan[];
  claims: RunClaim[];
  traces: RunTrace[];
};

export type EvalMetric = {
  id: string;
  label: string;
  value: number;
  target: number;
  direction: "up" | "down";
  explanation: string;
};

export type EvalResult = {
  run_id: string;
  overall_score: number;
  metrics: EvalMetric[];
};

export type RunListItem = {
  id: string;
  created_at: string;
  status: string;
  subject: string;
  metrics: Record<string, number>;
};

export type AgentState = "idle" | "active" | "done" | "error";

export type StreamEvent =
  | { event: "agent.start"; data: { agent_id: string } }
  | { event: "agent.status"; data: { agent_id: string; message: string } }
  | { event: "agent.done"; data: { agent_id: string; stats: { v: string; l: string }; duration_ms: number } }
  | { event: "agent.error"; data: { agent_id: string; message: string } }
  | { event: "summary.append"; data: { index: number; text: string } }
  | { event: "run.done"; data: { run_id: string } }
  | { event: "run.error"; data: { message: string } }
  | { event: "eval.metric"; data: EvalMetric }
  | { event: "eval.done"; data: { run_id: string; score: number } }
  | { event: "eval.error"; data: { message: string } }
  | { event: "ping"; data: Record<string, never> };
