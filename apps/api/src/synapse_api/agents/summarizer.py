from .. import eventbus
from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..settings import get_settings
from .base import Agent, AgentContext


_LENGTH_TARGET = {
    "short": "3 bullets · 50 words",
    "medium": "5 bullets · 80 words",
    "long": "8 bullets · 140 words",
}

_STYLE_HINT = {
    "bullets": "numbered bullet sentences",
    "prose": "short prose paragraphs",
    "exec": "executive-summary bullets, lead with outcome",
    "tldr": "single concise paragraph (TL;DR)",
}

_AUDIENCE_HINT = {
    "qa": "quality analyst reviewing a customer-care call",
    "mgr": "manager skimming for signal and decisions",
    "research": "researcher reading a paper for key findings",
}


SYSTEM = (
    SYSTEM_BASE + "\n\n"
    "You are the Summarizer. Produce a faithful summary of the source. Output one "
    "sentence per line, no numbering, no extra commentary. Each sentence must be "
    "grounded in the source — do not introduce facts that are not present."
)


class SummarizerAgent(Agent):
    id = "summarize"
    label = "Summarizer"

    async def run(self, ctx: AgentContext) -> dict:
        s = ctx.settings
        await self.emit_status(ctx, f"drafting · target {_LENGTH_TARGET[s.length]}…")

        user = (
            f"Summarize for: {_AUDIENCE_HINT[s.audience]}.\n"
            f"Style: {_STYLE_HINT[s.style]}.\n"
            f"Target: {_LENGTH_TARGET[s.length]}.\n\n"
            "Output one sentence per line. No numbering. No preamble or epilogue."
        )

        sentences: list[str] = []
        buf = ""
        async with client().messages.stream(
            model=get_settings().agent_model,
            max_tokens=2048,
            system=system_with_cached_source(ctx.source, SYSTEM),
            messages=[{"role": "user", "content": user}],
        ) as stream:
            async for text in stream.text_stream:
                buf += text
                while "\n" in buf:
                    line, buf = buf.split("\n", 1)
                    line = line.strip()
                    if line:
                        sentences.append(line)
                        await eventbus.publish(ctx.run_id, "summary.append", {
                            "index": len(sentences) - 1,
                            "text": line,
                        })

        if buf.strip():
            sentences.append(buf.strip())
            await eventbus.publish(ctx.run_id, "summary.append", {
                "index": len(sentences) - 1,
                "text": buf.strip(),
            })

        ctx.summary_sentences = sentences
        await self.emit_status(ctx, f"draft v1 · {len(sentences)} bullets")
        return {"v": f"{len(sentences)} bullets", "l": "v1"}
