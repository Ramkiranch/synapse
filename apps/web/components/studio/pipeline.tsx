"use client";

import type { AgentInfo, AgentState } from "@/lib/types";
import { AgentNode, Connector } from "./agent-node";

export function Pipeline({
  agents,
  agentStates,
  agentMessages,
  agentStats,
  visible,
  running,
}: {
  agents: AgentInfo[];
  agentStates: Record<string, AgentState>;
  agentMessages: Record<string, string>;
  agentStats: Record<string, { v: string; l: string }>;
  visible: boolean;
  running: boolean;
}) {
  if (!visible) {
    return (
      <div className="flex items-center gap-3.5 px-4.5 py-3 border border-line rounded-lg bg-surface">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
          <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
          Pipeline
        </span>
        <span className="text-muted">Hidden · running silently</span>
        <div className="loading-line" />
      </div>
    );
  }

  return (
    <div className="bg-surface border border-line rounded-lg relative overflow-hidden">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
          <span className="inline-block w-1.5 h-1.5 bg-accent rounded-full mr-2 align-middle" />
          Pipeline
        </div>
        <div className="text-muted font-mono text-[11.5px]">
          {agents.length} agents · sequential + parallel verification
        </div>
      </div>
      <div className="flex items-stretch p-4 gap-0 overflow-x-auto">
        {agents.map((agent, i) => (
          <div className="flex items-center" key={agent.id}>
            <AgentNode
              agent={agent}
              state={agentStates[agent.id] ?? "idle"}
              message={agentMessages[agent.id]}
              stats={agentStats[agent.id]}
            />
            {i < agents.length - 1 && (
              <Connector active={(agentStates[agents[i + 1].id] ?? "idle") !== "idle"} />
            )}
          </div>
        ))}
      </div>
      {running && <div className="pipeline-progress" />}
    </div>
  );
}
