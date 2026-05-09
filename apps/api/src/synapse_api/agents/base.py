import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from .. import eventbus
from ..schemas import (
    EditorOutput,
    ExtractorOutput,
    FactCheckOutput,
    IngestorOutput,
    RunSettings,
    ToneAuditOutput,
)

# Stable UI metadata. Frontend uses the same IDs/colors/glyphs as the design.
AGENTS: list[dict[str, str]] = [
    {"id": "ingest",    "name": "Ingestor",      "role": "Parse + chunk source",          "glyph": "IN", "color": "#8ab4ff"},
    {"id": "extract",   "name": "Extractor",     "role": "Pull entities, claims, intents","glyph": "EX", "color": "#f2a4d6"},
    {"id": "summarize", "name": "Summarizer",    "role": "Condense to target length",     "glyph": "SU", "color": "#e6f25a"},
    {"id": "fact",      "name": "Fact-checker",  "role": "Verify claims vs source",       "glyph": "FC", "color": "#7ad9a4"},
    {"id": "tone",      "name": "Tone Auditor",  "role": "Sentiment + register match",    "glyph": "TA", "color": "#ff7a59"},
    {"id": "critic",    "name": "Editor",        "role": "Final polish + reconcile",      "glyph": "ED", "color": "#c9b8ff"},
]


@dataclass
class AgentContext:
    run_id: str
    source: str
    settings: RunSettings
    ingest: IngestorOutput | None = None
    extract: ExtractorOutput | None = None
    summary_sentences: list[str] = field(default_factory=list)
    fact: FactCheckOutput | None = None
    tone: ToneAuditOutput | None = None
    editor: EditorOutput | None = None
    extra: dict[str, Any] = field(default_factory=dict)


class Agent(ABC):
    id: str = ""
    label: str = ""

    async def emit_start(self, ctx: AgentContext) -> None:
        await eventbus.publish(ctx.run_id, "agent.start", {"agent_id": self.id})

    async def emit_status(self, ctx: AgentContext, message: str) -> None:
        await eventbus.publish(ctx.run_id, "agent.status", {
            "agent_id": self.id, "message": message,
        })

    async def emit_done(self, ctx: AgentContext, stats: dict, ms: int) -> None:
        await eventbus.publish(ctx.run_id, "agent.done", {
            "agent_id": self.id, "stats": stats, "duration_ms": ms,
        })

    async def emit_error(self, ctx: AgentContext, message: str) -> None:
        await eventbus.publish(ctx.run_id, "agent.error", {
            "agent_id": self.id, "message": message,
        })

    async def __call__(self, ctx: AgentContext) -> tuple[dict, int]:
        await self.emit_start(ctx)
        t0 = time.perf_counter()
        try:
            stats = await self.run(ctx)
        except Exception as exc:
            ms = int((time.perf_counter() - t0) * 1000)
            await self.emit_error(ctx, f"{type(exc).__name__}: {exc}")
            raise
        ms = int((time.perf_counter() - t0) * 1000)
        await self.emit_done(ctx, stats, ms)
        return stats, ms

    @abstractmethod
    async def run(self, ctx: AgentContext) -> dict:
        """Execute the agent. Return short stats dict for the UI."""
