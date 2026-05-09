"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentState, StreamEvent } from "./types";

export type RunStreamState = {
  phase: "idle" | "running" | "done" | "error";
  agentStates: Record<string, AgentState>;
  agentMessages: Record<string, string>;
  agentStats: Record<string, { v: string; l: string }>;
  sentences: string[];
  error?: string;
};

const initial: RunStreamState = {
  phase: "idle",
  agentStates: {},
  agentMessages: {},
  agentStats: {},
  sentences: [],
};

export function useRunStream(
  runId: string | null,
  agentIds: string[],
  opts: { enabled?: boolean } = {}
) {
  // `enabled` lets the caller hold the runId in URL state without opening a
  // stream. We only subscribe when the user *just* started this run — past
  // runs are loaded by fetching the persisted record, not by replaying SSE.
  const enabled = opts.enabled ?? true;
  const [state, setState] = useState<RunStreamState>(() => ({
    ...initial,
    agentStates: Object.fromEntries(agentIds.map((id) => [id, "idle"])),
  }));
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!runId || !enabled) return;

    setState({
      ...initial,
      phase: "running",
      agentStates: Object.fromEntries(agentIds.map((id) => [id, "idle"])),
    });

    const es = new EventSource(`/api/runs/${runId}/stream`);
    sourceRef.current = es;

    const handle = (ev: MessageEvent, type: StreamEvent["event"]) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(ev.data);
      } catch {
        return;
      }
      const data = parsed as Record<string, unknown>;

      setState((s) => {
        switch (type) {
          case "agent.start": {
            const id = data.agent_id as string;
            return { ...s, agentStates: { ...s.agentStates, [id]: "active" } };
          }
          case "agent.status": {
            const id = data.agent_id as string;
            return { ...s, agentMessages: { ...s.agentMessages, [id]: data.message as string } };
          }
          case "agent.done": {
            const id = data.agent_id as string;
            const stats = data.stats as { v: string; l: string };
            return {
              ...s,
              agentStates: { ...s.agentStates, [id]: "done" },
              agentStats: { ...s.agentStats, [id]: stats },
            };
          }
          case "agent.error": {
            const id = data.agent_id as string;
            return {
              ...s,
              agentStates: { ...s.agentStates, [id]: "error" },
              agentMessages: { ...s.agentMessages, [id]: data.message as string },
            };
          }
          case "summary.append": {
            const text = data.text as string;
            return { ...s, sentences: [...s.sentences, text] };
          }
          case "run.done":
            return { ...s, phase: "done" };
          case "run.error":
            return { ...s, phase: "error", error: data.message as string };
          default:
            return s;
        }
      });
    };

    const events: StreamEvent["event"][] = [
      "agent.start",
      "agent.status",
      "agent.done",
      "agent.error",
      "summary.append",
      "run.done",
      "run.error",
    ];
    events.forEach((t) => es.addEventListener(t, (ev) => handle(ev as MessageEvent, t)));
    es.onerror = () => {
      es.close();
    };

    return () => {
      es.close();
      sourceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, enabled]);

  return state;
}

export type EvalStreamState = {
  metrics: Record<string, { value: number; explanation: string; target: number; direction: "up" | "down"; label: string }>;
  overallScore: number | null;
  done: boolean;
  error?: string;
};

export function useEvalStream(runId: string | null) {
  const [state, setState] = useState<EvalStreamState>({ metrics: {}, overallScore: null, done: false });

  useEffect(() => {
    if (!runId) return;
    setState({ metrics: {}, overallScore: null, done: false });

    const es = new EventSource(`/api/runs/${runId}/stream`);
    es.addEventListener("eval.metric", (ev) => {
      const d = JSON.parse((ev as MessageEvent).data);
      setState((s) => ({
        ...s,
        metrics: {
          ...s.metrics,
          [d.id]: { value: d.value, explanation: d.explanation, target: d.target, direction: d.direction, label: d.label },
        },
      }));
    });
    es.addEventListener("eval.done", (ev) => {
      const d = JSON.parse((ev as MessageEvent).data);
      setState((s) => ({ ...s, overallScore: d.score, done: true }));
      es.close();
    });
    es.addEventListener("eval.error", (ev) => {
      const d = JSON.parse((ev as MessageEvent).data);
      setState((s) => ({ ...s, error: d.message, done: true }));
      es.close();
    });
    es.onerror = () => es.close();

    return () => es.close();
  }, [runId]);

  return state;
}
