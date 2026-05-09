from datetime import datetime, timezone

from sqlalchemy import select

from .. import eventbus
from ..agents import PIPELINE, AgentContext
from ..db import session_scope
from ..models import AgentTrace, Claim, Run, SourceSpan
from ..schemas import RunSettings


async def run_pipeline(run_id: str) -> None:
    """Drive the 6-agent summarization pipeline for a persisted Run."""

    async with session_scope() as s:
        run = await s.get(Run, run_id)
        if not run:
            return
        ctx = AgentContext(
            run_id=run_id,
            source=run.source or run.input_text,
            settings=RunSettings.model_validate(run.settings_json or {}),
        )
        run.status = "running"
        await s.flush()

    try:
        for AgentCls in PIPELINE:
            agent = AgentCls()
            stats, ms = await agent(ctx)
            async with session_scope() as s:
                trace = AgentTrace(
                    run_id=run_id,
                    agent_id=agent.id,
                    finished_at=datetime.now(timezone.utc),
                    status_message=", ".join(f"{k}={v}" for k, v in stats.items()),
                    output_json=_serialize_agent_output(agent.id, ctx),
                    duration_ms=ms,
                )
                s.add(trace)
    except Exception as exc:
        async with session_scope() as s:
            run = await s.get(Run, run_id)
            if run:
                run.status = "failed"
        await eventbus.publish(run_id, "run.error", {"message": str(exc)})
        await eventbus.close(run_id)
        return

    # Persist final summary, claims, spans
    async with session_scope() as s:
        run = await s.get(Run, run_id)
        assert run is not None
        run.status = "done"
        if ctx.editor:
            run.summary = "\n".join(s_.text for s_ in ctx.editor.sentences)
            run.subject = ctx.editor.subject
            run.outcome = ctx.editor.outcome
            run.sentiment = ctx.editor.sentiment
            for i, sent in enumerate(ctx.editor.sentences):
                s.add(
                    Claim(
                        run_id=run_id,
                        index=i + 1,
                        text=sent.text,
                        confidence=sent.confidence,
                        source_span_ids=sent.sources,
                    )
                )
        if ctx.ingest:
            used_ids: set[int] = set()
            if ctx.editor:
                for sent in ctx.editor.sentences:
                    used_ids.update(sent.sources)
            for sp in ctx.ingest.spans:
                s.add(
                    SourceSpan(
                        run_id=run_id,
                        index=sp.index,
                        text=sp.text,
                        used=sp.index in used_ids,
                    )
                )

    await eventbus.publish(run_id, "run.done", {"run_id": run_id})
    await eventbus.close(run_id)


def _serialize_agent_output(agent_id: str, ctx: AgentContext) -> dict:
    if agent_id == "ingest" and ctx.ingest:
        return {"spans": [s.model_dump() for s in ctx.ingest.spans]}
    if agent_id == "extract" and ctx.extract:
        return ctx.extract.model_dump()
    if agent_id == "summarize":
        return {"sentences": ctx.summary_sentences}
    if agent_id == "fact" and ctx.fact:
        return ctx.fact.model_dump()
    if agent_id == "tone" and ctx.tone:
        return ctx.tone.model_dump()
    if agent_id == "critic" and ctx.editor:
        return ctx.editor.model_dump()
    return {}


async def latest_run_id() -> str | None:
    async with session_scope() as s:
        row = await s.execute(select(Run.id).order_by(Run.created_at.desc()).limit(1))
        result = row.scalar_one_or_none()
        return result
