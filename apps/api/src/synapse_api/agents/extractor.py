from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..schemas import ExtractorOutput
from ..settings import get_settings
from .base import Agent, AgentContext


SYSTEM = (
    SYSTEM_BASE + "\n\n"
    "You are the Extractor. Identify the key entities, intents, and atomic factual "
    "claims present in the source. Each claim must be grounded in one or more source "
    "span indices. Return only what is explicitly supported by the source — do not "
    "infer or generalize."
)


class ExtractorAgent(Agent):
    id = "extract"
    label = "Extractor"

    async def run(self, ctx: AgentContext) -> dict:
        await self.emit_status(ctx, "extracting entities + claims…")
        spans_text = "\n".join(f"S{s.index:02d}: {s.text}" for s in (ctx.ingest.spans if ctx.ingest else []))
        user = (
            f"<spans>\n{spans_text}\n</spans>\n\n"
            "Extract entities, intents, and atomic claims. Each claim's `span_ids` "
            "must reference span indices that directly support it (use the SXX numbers, "
            "as integers without the S prefix). Also produce a one-line `subject` "
            "describing what the source is about."
        )

        msg = await client().messages.parse(
            model=get_settings().agent_model,
            max_tokens=2048,
            system=system_with_cached_source(ctx.source, SYSTEM),
            messages=[{"role": "user", "content": user}],
            output_format=ExtractorOutput,
        )
        out: ExtractorOutput = msg.parsed_output
        ctx.extract = out
        await self.emit_status(
            ctx,
            f"{len(out.claims)} claims · {len(out.entities)} entities",
        )
        return {"v": f"{len(out.claims)} claims", "l": f"{len(out.entities)} entities"}
