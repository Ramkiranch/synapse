import { Check } from "lucide-react";
import type { AgentInfo, AgentState } from "@/lib/types";

export function AgentNode({
  agent,
  state,
  message,
  stats,
}: {
  agent: AgentInfo;
  state: AgentState;
  message?: string;
  stats?: { v: string; l: string };
}) {
  const isActive = state === "active";
  const isDone = state === "done";

  return (
    <div
      className={`flex-1 min-w-[130px] p-3 rounded-md border transition-colors flex flex-col gap-2.5 ${
        isActive
          ? "border-[color:rgb(var(--accent-rgb)/0.6)]"
          : isDone
          ? "border-transparent bg-bg-2"
          : "border-transparent"
      }`}
      style={isActive ? { background: "rgba(214,226,58,0.18)" } : undefined}
    >
      <div className="flex gap-2.5 items-start">
        <div
          className="w-8 h-8 rounded grid place-items-center relative flex-shrink-0 font-mono text-[11px] font-semibold border"
          style={{
            color: agent.color,
            borderColor: isActive || isDone ? agent.color : "var(--line-2)",
            background: isDone ? agent.color : "var(--bg)",
          }}
        >
          {isActive && (
            <div
              className="absolute inset-[3px] rounded-full animate-spin"
              style={{
                border: "1.5px solid transparent",
                borderTopColor: agent.color,
                borderRightColor: agent.color,
              }}
            />
          )}
          {isDone && <Check size={14} className="text-accent-ink" />}
          {state === "idle" && <span className="opacity-70">{agent.glyph}</span>}
        </div>

        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold">{agent.name}</div>
          <div className="text-[10.5px] leading-tight text-muted">{agent.role}</div>
        </div>
      </div>

      <div className="text-[11px] pt-2 border-t border-dashed border-line min-h-[28px] flex items-center">
        {state === "idle" && <span className="text-muted font-mono">— waiting</span>}
        {state === "active" && (
          <span className="inline-flex items-baseline gap-1 font-mono text-text-2">
            <span className="text-accent animate-pulse">▋</span>
            <span className="text-[10.5px]">{message ?? "working…"}</span>
          </span>
        )}
        {state === "done" && stats && (
          <div className="flex gap-2 items-baseline">
            <span className="text-[12px] font-semibold font-mono">{stats.v}</span>
            <span className="text-[10px] text-muted font-mono">{stats.l}</span>
          </div>
        )}
        {state === "error" && (
          <span className="text-[10.5px] font-mono text-warn">{message ?? "failed"}</span>
        )}
      </div>
    </div>
  );
}

export function Connector({ active }: { active: boolean }) {
  return (
    <div
      className="flex items-center w-6 flex-shrink-0"
      style={{ color: active ? "var(--accent)" : "var(--line-2)" }}
    >
      <svg width="100%" height="2" preserveAspectRatio="none">
        <line
          x1="0"
          y1="1"
          x2="100%"
          y2="1"
          stroke="currentColor"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
