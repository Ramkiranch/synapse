import re

from .base import Agent, AgentContext
from ..schemas import IngestSpan, IngestorOutput


_SPAN_SPLIT = re.compile(r"(?:(?<=[.!?])\s+|\n+)")


class IngestorAgent(Agent):
    id = "ingest"
    label = "Ingestor"

    async def run(self, ctx: AgentContext) -> dict:
        await self.emit_status(ctx, "chunking source…")
        # Deterministic local chunker keeps the cache clean. Dialogue lines and
        # sentence-terminated text both produce useful spans without an LLM call.
        raw = ctx.source.strip()
        spans: list[IngestSpan] = []
        idx = 1
        for chunk in _SPAN_SPLIT.split(raw):
            text = chunk.strip()
            if not text:
                continue
            spans.append(IngestSpan(index=idx, text=text))
            idx += 1
            if idx > 200:  # safety cap
                break

        ctx.ingest = IngestorOutput(spans=spans)
        token_estimate = max(1, len(raw) // 4)
        await self.emit_status(
            ctx,
            f"chunked · {len(spans)} spans · ~{token_estimate} tokens",
        )
        return {"v": f"{token_estimate} tok", "l": f"{len(spans)} spans"}
