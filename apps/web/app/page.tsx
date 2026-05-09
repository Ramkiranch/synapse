"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopBar } from "@/components/topbar";
import { InputPanel } from "@/components/studio/input-panel";
import { OutputPanel } from "@/components/studio/output-panel";
import { Pipeline } from "@/components/studio/pipeline";
import { api } from "@/lib/api";
import { useRunStream } from "@/lib/sse";
import type { AgentInfo, AgentState, Run, RunSettings } from "@/lib/types";

type Tab = "audio" | "doc" | "text" | "url";

// useSearchParams() needs a Suspense boundary in Next 15 (CSR bailout
// during static generation). Split the page to satisfy that constraint.
export default function StudioPage() {
  return (
    <Suspense fallback={null}>
      <StudioInner />
    </Suspense>
  );
}

function StudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlRunId = searchParams.get("run");

  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [tab, setTab] = useState<Tab>("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [settings, setSettings] = useState<RunSettings>({
    length: "medium",
    style: "bullets",
    audience: "qa",
  });
  // runId is the URL state — survives navigation. liveRun gates the SSE
  // connection so we don't reconnect to a finished run on remount.
  const [runId, setRunId] = useState<string | null>(urlRunId);
  const [liveRun, setLiveRun] = useState(false);
  const [runDetail, setRunDetail] = useState<Run | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const stream = useRunStream(runId, agents.map((a) => a.id), { enabled: liveRun });

  // Initial bootstrap: agents + sample text. Skip the sample if we're
  // hydrating an existing run from the URL — the input is irrelevant then.
  useEffect(() => {
    let cancelled = false;
    Promise.all([api.agents(), api.sample()]).then(([a, s]) => {
      if (cancelled) return;
      setAgents(a);
      if (!text && !urlRunId) setText(s.text);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate the run detail when arriving with ?run=… (or after a live run finishes).
  // On the first arrival via URL we also restore the input panel from the run's
  // saved input_kind / input_text / settings, so navigating away and back
  // doesn't blow away the user's pasted text or chosen settings.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (!runId) return;
    api
      .run(runId)
      .then((detail) => {
        setRunDetail(detail);
        if (!hydratedRef.current && urlRunId === runId) {
          hydratedRef.current = true;
          if (detail.input_kind === "url") {
            setTab("url");
            setUrl(detail.input_text);
            setText("");
          } else {
            setTab("text");
            setText(detail.input_text);
            setUrl("");
          }
          setSettings(detail.settings);
        }
      })
      .catch(() => setRunDetail(null));
  }, [runId, urlRunId]);

  // When the live stream signals done, refetch the persisted detail so the
  // UI flips from streaming sentences to numbered claims with confidence.
  useEffect(() => {
    if (stream.phase === "done" && runId) {
      api.run(runId).then(setRunDetail);
      setLiveRun(false);
    }
  }, [stream.phase, runId]);

  const handleRun = useCallback(async () => {
    setRunDetail(null);
    try {
      const body =
        tab === "url"
          ? { input_kind: "url" as const, input_text: url, settings }
          : { input_kind: "text" as const, input_text: text, settings };
      const { run_id } = await api.createRun(body);
      setRunId(run_id);
      setLiveRun(true);
      router.replace(`/?run=${run_id}`, { scroll: false });
    } catch (e) {
      setToast(`Failed to start run: ${(e as Error).message}`);
    }
  }, [tab, text, url, settings, router]);

  const handleLoadSample = useCallback(async () => {
    const { text: t } = await api.sample();
    setText(t);
    setTab("text");
  }, []);

  const handleCopy = useCallback(() => {
    const summary = runDetail?.summary ?? stream.sentences.join("\n");
    if (!summary) return;
    navigator.clipboard.writeText(summary);
    setToast("Summary copied to clipboard");
  }, [runDetail, stream.sentences]);

  const handlePdf = useCallback(() => {
    if (!runId) return;
    window.open(api.pdfUrl(runId), "_blank");
  }, [runId]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  // When not actively streaming, derive the pipeline visualization from the
  // persisted run's traces so the agent nodes show "done" instead of "idle".
  const persistedAgentStates = useMemo<Record<string, AgentState>>(() => {
    if (!runDetail) return {};
    return Object.fromEntries(runDetail.traces.map((t) => [t.agent_id, "done" as AgentState]));
  }, [runDetail]);

  const persistedAgentStats = useMemo<Record<string, { v: string; l: string }>>(() => {
    if (!runDetail) return {};
    return Object.fromEntries(
      runDetail.traces.map((t) => {
        const stats: { v: string; l: string } = { v: "", l: "" };
        // status_message format: "v=foo, l=bar"
        for (const pair of t.status_message.split(", ")) {
          const eq = pair.indexOf("=");
          if (eq <= 0) continue;
          const k = pair.slice(0, eq);
          const v = pair.slice(eq + 1);
          if (k === "v" || k === "l") stats[k] = v;
        }
        return [t.agent_id, stats];
      })
    );
  }, [runDetail]);

  // Derived view state — stream takes precedence while live; otherwise the
  // persisted run is the source of truth.
  const agentStates = liveRun ? stream.agentStates : persistedAgentStates;
  const agentStats = liveRun ? stream.agentStats : persistedAgentStats;
  const effectivePhase: typeof stream.phase =
    liveRun
      ? stream.phase
      : runDetail && runDetail.claims.length > 0
      ? "done"
      : "idle";

  return (
    <>
      <TopBar runId={runId} />
      <main className="px-8 pt-6 pb-10 max-w-studio mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="flex flex-col gap-6 min-w-0">
            <InputPanel
              tab={tab}
              setTab={setTab}
              text={text}
              setText={setText}
              url={url}
              setUrl={setUrl}
              settings={settings}
              setSettings={setSettings}
              onRun={handleRun}
              onLoadSample={handleLoadSample}
              running={effectivePhase === "running"}
            />
            <Pipeline
              agents={agents}
              agentStates={agentStates}
              agentMessages={stream.agentMessages}
              agentStats={agentStats}
              visible
              running={effectivePhase === "running"}
            />
          </div>

          <div className="min-w-0">
            <OutputPanel
              phase={effectivePhase}
              runId={runId}
              runDetail={runDetail}
              streamedSentences={stream.sentences}
              onCopy={handleCopy}
              onRegen={handleRun}
              onPdf={handlePdf}
            />
          </div>
        </div>
      </main>

      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 px-4 py-2.5 bg-surface border border-accent rounded text-text text-[13px] flex items-center gap-2.5 shadow-lg z-50 animate-fade-in">
          {toast}
        </div>
      )}
    </>
  );
}
