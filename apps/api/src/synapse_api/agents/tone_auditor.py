from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..schemas import ToneAuditOutput
from ..settings import get_settings
from .base import Agent, AgentContext


SYSTEM = (
    SYSTEM_BASE + "\n\n"
    "You are the Tone Auditor. Score how well the summary preserves the source's "
    "sentiment and register (formal/informal, technical/lay, etc.). Be specific in "
    "your notes about any drift you observed."
)


class ToneAuditorAgent(Agent):
    id = "tone"
    label = "Tone Auditor"

    async def run(self, ctx: AgentContext) -> dict:
        sentences = ctx.summary_sentences
        summary = "\n".join(sentences)
        user = (
            f"<summary>\n{summary}\n</summary>\n\n"
            "Score sentiment_match and register_match in 0..1. Briefly describe the "
            "source sentiment and the summary sentiment. Use plain English."
        )

        await self.emit_status(ctx, "scoring sentiment + register…")
        msg = await client().messages.parse(
            model=get_settings().agent_model,
            max_tokens=512,
            system=system_with_cached_source(ctx.source, SYSTEM),
            messages=[{"role": "user", "content": user}],
            output_format=ToneAuditOutput,
        )
        out: ToneAuditOutput = msg.parsed_output
        ctx.tone = out
        avg = round((out.sentiment_match + out.register_match) / 2, 2)
        await self.emit_status(ctx, f"register: {out.sentiment_summary or '—'}")
        return {"v": f"{avg:.2f}", "l": "match"}
