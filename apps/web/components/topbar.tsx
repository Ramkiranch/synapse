"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TopBar({ runId }: { runId?: string | null }) {
  const path = usePathname();
  const onStudio = path === "/" || path === "/studio";

  return (
    <header className="flex items-center justify-between h-14 px-6 border-b border-line bg-bg sticky top-0 z-50">
      <div className="flex items-center gap-2.5 font-mono text-[12px] uppercase tracking-[0.04em]">
        <div className="grid place-items-center w-[22px] h-[22px] bg-accent text-accent-ink rounded-[2px] font-bold">
          S
        </div>
        <span className="text-text font-semibold">SYNAPSE</span>
        <span className="text-dim">/</span>
        <span className="text-muted">summarizer</span>
      </div>

      <nav className="flex p-[3px] border border-line rounded-full bg-surface">
        <Link
          href={runId ? `/?run=${runId}` : "/"}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium rounded-full ${
            onStudio ? "bg-accent text-accent-ink" : "text-muted hover:text-text"
          }`}
        >
          <span className="font-mono text-[10px] opacity-60">01</span>
          Studio
        </Link>
        <Link
          href={runId ? `/eval/${runId}` : "/eval"}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium rounded-full ${
            !onStudio ? "bg-accent text-accent-ink" : "text-muted hover:text-text"
          }`}
        >
          <span className="font-mono text-[10px] opacity-60">02</span>
          Evaluation
        </Link>
      </nav>

      <div className="flex items-center gap-3">
        {runId && (
          <div className="font-mono text-[11.5px] text-muted px-2 py-1 border border-line rounded bg-surface">
            RUN · {runId}
          </div>
        )}
        <button
          className="px-2 py-1 text-text-2 border border-line rounded text-[13px] hover:border-line-2 hover:text-text hover:bg-surface"
          title="Help"
        >
          ?
        </button>
      </div>
    </header>
  );
}
