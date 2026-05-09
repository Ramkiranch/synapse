from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..schemas import FactCheckOutput
from ..settings import get_settings
from .base import Agent, AgentContext


SYSTEM = (
    SYSTEM_BASE + "\n\n"
    "You are the Fact-checker. For each summary sentence, decide whether the source "
    "directly supports it. List the supporting span indices. If a sentence is partly "
    "supported, lower the confidence and note what is missing."
)


class FactCheckerAgent(Agent):
    id = "fact"
    label = "Fact-checker"

    async def run(self, ctx: AgentContext) -> dict:
        sentences = ctx.summary_sentences
        if not sentences:
            ctx.fact = FactCheckOutput(results=[])
            await self.emit_status(ctx, "no claims to verify")
            return {"v": "0/0", "l": "verified"}

        spans_text = "\n".join(
            f"S{s.index:02d}: {s.text}"
            for s in (ctx.ingest.spans if ctx.ingest else [])
        )
        sents_text = "\n".join(f"C{i+1:02d}: {t}" for i, t in enumerate(sentences))

        user = (
            f"<spans>\n{spans_text}\n</spans>\n\n"
            f"<summary>\n{sents_text}\n</summary>\n\n"
            "For each summary sentence, return {sentence_index, supported, confidence (0..1), "
            "source_ids[], note}. `sentence_index` is the C number (1-indexed). `source_ids` "
            "must be span indices (the SXX numbers, as integers without the S prefix)."
        )

        await self.emit_status(ctx, f"verifying {len(sentences)} claims…")
        msg = await client().messages.parse(
            model=get_settings().agent_model,
            max_tokens=2048,
            system=system_with_cached_source(ctx.source, SYSTEM),
            messages=[{"role": "user", "content": user}],
            output_format=FactCheckOutput,
        )
        out: FactCheckOutput = msg.parsed_output
        ctx.fact = out
        verified = sum(1 for r in out.results if r.supported)
        await self.emit_status(ctx, f"{verified}/{len(out.results)} verified")
        return {"v": f"{verified}/{len(out.results)}", "l": "verified"}
