from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..schemas import EditorOutput
from ..settings import get_settings
from .base import Agent, AgentContext


SYSTEM = (
    SYSTEM_BASE + "\n\n"
    "You are the Editor. Reconcile the draft summary with the fact-check and tone "
    "audit results: rewrite low-confidence sentences for accuracy, tighten wording, "
    "and surface outcome + sentiment metadata. Preserve the bullet count unless a "
    "sentence is unsalvageable (in which case omit it). Each output sentence must "
    "carry a confidence score and the source span indices that support it."
)


class EditorAgent(Agent):
    id = "critic"
    label = "Editor"

    async def run(self, ctx: AgentContext) -> dict:
        spans_text = "\n".join(
            f"S{s.index:02d}: {s.text}"
            for s in (ctx.ingest.spans if ctx.ingest else [])
        )
        draft = "\n".join(f"- {s}" for s in ctx.summary_sentences)
        fact_lines = []
        if ctx.fact:
            for r in ctx.fact.results:
                fact_lines.append(
                    f"C{r.sentence_index:02d}: supported={r.supported} conf={r.confidence:.2f} "
                    f"sources={r.source_ids} note={r.note!r}"
                )
        fact_text = "\n".join(fact_lines) or "(no fact-check available)"
        tone_text = (
            f"sentiment_source={ctx.tone.sentiment_source!r} "
            f"sentiment_summary={ctx.tone.sentiment_summary!r} "
            f"register_match={ctx.tone.register_match:.2f} "
            f"sentiment_match={ctx.tone.sentiment_match:.2f}"
            if ctx.tone
            else "(no tone audit)"
        )

        user = (
            f"<spans>\n{spans_text}\n</spans>\n\n"
            f"<draft>\n{draft}\n</draft>\n\n"
            f"<factcheck>\n{fact_text}\n</factcheck>\n\n"
            f"<tone>\n{tone_text}\n</tone>\n\n"
            "Produce the final summary. Set `subject` to a one-line description of "
            "what the source is about. Set `outcome` (e.g. Resolved, Pending, "
            "Escalated) and `sentiment` (e.g. Neutral → Positive). For each output "
            "sentence include `text`, `confidence` in 0..1, and `sources` (span "
            "indices as integers)."
        )

        await self.emit_status(ctx, "polishing draft v2…")
        msg = await client().messages.parse(
            model=get_settings().agent_model,
            max_tokens=2048,
            system=system_with_cached_source(ctx.source, SYSTEM),
            messages=[{"role": "user", "content": user}],
            output_format=EditorOutput,
        )
        out: EditorOutput = msg.parsed_output
        ctx.editor = out
        rewrites = max(0, len(ctx.summary_sentences) - len(out.sentences)) + sum(
            1 for s in out.sentences if s.confidence < 0.95
        )
        await self.emit_status(ctx, f"final · {len(out.sentences)} bullets · {rewrites} rewrites")
        return {"v": "✓ pass", "l": f"{rewrites} rewrites"}
