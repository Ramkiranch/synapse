"use client";

import { FileText, Headphones, Link as LinkIcon, Sparkles, Type } from "lucide-react";
import type { RunSettings } from "@/lib/types";

const TABS = [
  { id: "audio", label: "Audio", Icon: Headphones, disabled: true },
  { id: "doc", label: "Document", Icon: FileText, disabled: true },
  { id: "text", label: "Text", Icon: Type, disabled: false },
  { id: "url", label: "URL", Icon: LinkIcon, disabled: false },
] as const;

type Tab = (typeof TABS)[number]["id"];

const SEG: Record<keyof RunSettings, [string, string][]> = {
  length: [["short", "Short"], ["medium", "Medium"], ["long", "Long"]],
  style: [["bullets", "Bullets"], ["prose", "Prose"], ["exec", "Executive"], ["tldr", "TL;DR"]],
  audience: [["qa", "QA Analyst"], ["mgr", "Manager"], ["research", "Researcher"]],
};

export function InputPanel({
  tab,
  setTab,
  text,
  setText,
  url,
  setUrl,
  settings,
  setSettings,
  onRun,
  onLoadSample,
  running,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  text: string;
  setText: (v: string) => void;
  url: string;
  setUrl: (v: string) => void;
  settings: RunSettings;
  setSettings: (s: RunSettings) => void;
  onRun: () => void;
  onLoadSample: () => void;
  running: boolean;
}) {
  const inputReady = tab === "text" ? text.trim().length > 0 : tab === "url" ? url.trim().length > 0 : false;

  return (
    <div className="bg-surface border border-line rounded-lg">
      <div className="flex items-center justify-between px-4.5 py-3.5 border-b border-line">
        <div className="text-[13px] font-semibold">Source</div>
        <div className="flex">
          {TABS.map(({ id, label, Icon, disabled }) => (
            <button
              key={id}
              disabled={disabled}
              onClick={() => !disabled && setTab(id)}
              title={disabled ? "Coming soon" : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded ${
                tab === id
                  ? "text-text bg-surface-2 shadow-[inset_0_0_0_1px_var(--line-2)]"
                  : disabled
                  ? "text-dim cursor-not-allowed"
                  : "text-muted hover:text-text-2"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4.5 py-4">
        {tab === "text" && (
          <>
            <label className="block font-mono text-[10.5px] tracking-[0.08em] uppercase text-muted mb-2">
              Paste transcript or document text
            </label>
            <textarea
              rows={12}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your call transcript, paper excerpt, or any text..."
              className="w-full bg-bg-2 border border-line text-text rounded p-3 font-sans text-sm resize-none focus:outline-none focus:border-accent placeholder:text-dim"
            />
            <div className="mt-2.5 flex items-center justify-between text-[12px]">
              <span className="text-muted font-mono">
                {text.length.toLocaleString()} chars · ~{Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 200))} min read
              </span>
              <button
                onClick={onLoadSample}
                className="text-accent font-mono text-[11.5px] uppercase tracking-[0.04em] hover:underline"
              >
                Load sample call
              </button>
            </div>
          </>
        )}

        {tab === "url" && (
          <>
            <label className="block font-mono text-[10.5px] tracking-[0.08em] uppercase text-muted mb-2">
              Web URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://arxiv.org/abs/2405.04532"
              className="w-full bg-bg-2 border border-line text-text rounded p-3 font-sans text-sm focus:outline-none focus:border-accent placeholder:text-dim"
            />
            <div className="mt-2.5 text-[12px] text-muted">
              Fetches readable content via readability extractor.
            </div>
          </>
        )}

        {(tab === "audio" || tab === "doc") && (
          <div className="border border-dashed border-line-2 rounded p-9 text-center bg-bg-2 flex flex-col items-center gap-2">
            <div className="w-11 h-11 grid place-items-center border border-line-2 rounded-lg text-muted mb-1.5">
              {tab === "audio" ? <Headphones size={20} /> : <FileText size={20} />}
            </div>
            <div className="text-sm font-semibold">{tab === "audio" ? "Audio upload" : "Document upload"}</div>
            <div className="text-[12px] text-muted">Coming soon — text & URL only in v1.</div>
          </div>
        )}
      </div>

      <div className="border-t border-line px-4.5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex gap-4.5 flex-wrap">
          {(Object.keys(SEG) as (keyof RunSettings)[]).map((field) => (
            <div key={field} className="flex flex-col gap-1.5">
              <span className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-muted">
                {field}
              </span>
              <div className="flex bg-bg-2 border border-line rounded p-0.5">
                {SEG[field].map(([v, l]) => {
                  const active = settings[field] === v;
                  return (
                    <button
                      key={v}
                      onClick={() => setSettings({ ...settings, [field]: v as never })}
                      className={`px-2.5 py-1 text-[11.5px] rounded-[3px] ${
                        active
                          ? "bg-surface-2 text-text shadow-[0_0_0_1px_var(--line-2)]"
                          : "text-muted hover:text-text"
                      }`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onRun}
          disabled={running || !inputReady}
          className="flex items-center gap-2 bg-accent text-accent-ink rounded font-semibold text-[13px] px-4 py-2.5 hover:bg-accent-d disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Sparkles size={14} />
          {running ? "Running pipeline…" : "Summarize"}
          <span className="ml-1 font-mono text-[10.5px] px-1.5 py-px border border-line-2 rounded text-muted bg-bg-2">
            ⌘ ⏎
          </span>
        </button>
      </div>
    </div>
  );
}
