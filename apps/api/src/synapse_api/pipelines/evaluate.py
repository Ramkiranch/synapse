import asyncio

from sqlalchemy import delete, select

from .. import eventbus
from ..db import session_scope
from ..evaluators import EVALUATORS
from ..evaluators._base import EvalContext, Evaluator
from ..models import EvalResult, Run, SourceSpan


async def run_evaluation(run_id: str) -> None:
    async with session_scope() as s:
        run = await s.get(Run, run_id)
        if not run or not run.summary:
            await eventbus.publish(run_id, "eval.error", {"message": "no summary"})
            await eventbus.close(run_id)
            return
        spans = (
            await s.execute(
                select(SourceSpan)
                .where(SourceSpan.run_id == run_id)
                .order_by(SourceSpan.index)
            )
        ).scalars().all()
        spans_text = "\n".join(f"S{sp.index:02d}: {sp.text}" for sp in spans)
        ctx = EvalContext(
            run_id=run_id,
            source=run.source or run.input_text,
            summary=run.summary,
            spans_text=spans_text,
        )

    # Run all evaluators concurrently. Each emits its own SSE event when done.
    async def _run_one(EvalCls: type[Evaluator]) -> tuple[Evaluator, float, str]:
        evaluator = EvalCls()
        value, explanation = await evaluator.run(ctx)
        await evaluator.emit_metric(ctx, value, explanation)
        return evaluator, value, explanation

    results = await asyncio.gather(*[_run_one(c) for c in EVALUATORS], return_exceptions=True)

    # Persist
    async with session_scope() as s:
        await s.execute(delete(EvalResult).where(EvalResult.run_id == run_id))
        score_acc: list[float] = []
        for r in results:
            if isinstance(r, Exception):
                continue
            evaluator, value, explanation = r
            s.add(
                EvalResult(
                    run_id=run_id,
                    metric_id=evaluator.id,
                    label=evaluator.label,
                    value=value,
                    target=evaluator.target,
                    direction=evaluator.direction,
                    explanation=explanation,
                )
            )
            # Score = mean of "up" metrics + (1 - hallucination)-style for "down".
            normalized = value if evaluator.direction == "up" else (1 - value)
            score_acc.append(normalized)
        overall = round(sum(score_acc) * 100 / len(score_acc)) if score_acc else 0
        run = await s.get(Run, run_id)
        if run:
            run.overall_score = float(overall)

    await eventbus.publish(run_id, "eval.done", {"run_id": run_id, "score": overall})
    await eventbus.close(run_id)
