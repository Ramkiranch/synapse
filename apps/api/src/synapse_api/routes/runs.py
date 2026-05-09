import asyncio
import secrets
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException, Response
from sqlalchemy import desc, select
from sqlalchemy.orm import selectinload

from ..db import session_scope
from ..models import AgentTrace, Claim, EvalResult, Run, SourceSpan
from ..pipelines.evaluate import run_evaluation
from ..pipelines.summarize import run_pipeline
from ..schemas import (
    AgentTraceOut,
    ClaimOut,
    CreateRunRequest,
    CreateRunResponse,
    EvalMetricOut,
    EvalOut,
    RunListItem,
    RunOut,
    RunSettings,
    SourceSpanOut,
)
from ..seeds import SAMPLE_TRANSCRIPT
from ..services.url_fetch import fetch_readable

router = APIRouter()


def _new_run_id() -> str:
    # Short, copy-friendly. R-XXXX uses 4 hex chars, 65k space — fine for v1.
    return f"R-{secrets.token_hex(2).upper()}"


@router.post("/runs", response_model=CreateRunResponse)
async def create_run(req: CreateRunRequest, background: BackgroundTasks) -> CreateRunResponse:
    if req.input_kind == "url":
        try:
            source = await fetch_readable(req.input_text)
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=f"URL fetch failed: {exc}")
    else:
        source = req.input_text

    if not source.strip():
        raise HTTPException(status_code=400, detail="empty source")

    run_id = _new_run_id()
    async with session_scope() as s:
        s.add(
            Run(
                id=run_id,
                created_at=datetime.now(timezone.utc),
                status="queued",
                input_kind=req.input_kind,
                input_text=req.input_text,
                source=source,
                settings_json=req.settings.model_dump(),
            )
        )

    background.add_task(_run_then_eval, run_id)
    return CreateRunResponse(run_id=run_id)


async def _run_then_eval(run_id: str) -> None:
    await run_pipeline(run_id)
    # Auto-trigger evaluation after the pipeline completes successfully.
    async with session_scope() as s:
        run = await s.get(Run, run_id)
        if run and run.status == "done":
            asyncio.create_task(run_evaluation(run_id))


@router.get("/runs", response_model=list[RunListItem])
async def list_runs(limit: int = 20) -> list[RunListItem]:
    async with session_scope() as s:
        rows = (
            await s.execute(
                select(Run).order_by(desc(Run.created_at)).limit(limit).options(
                    selectinload(Run.eval_results)
                )
            )
        ).scalars().all()
        return [
            RunListItem(
                id=r.id,
                created_at=r.created_at,
                status=r.status,
                subject=r.subject,
                metrics={m.metric_id: m.value for m in r.eval_results},
            )
            for r in rows
        ]


@router.get("/runs/{run_id}", response_model=RunOut)
async def get_run(run_id: str) -> RunOut:
    async with session_scope() as s:
        run = await s.get(
            Run,
            run_id,
            options=[
                selectinload(Run.spans),
                selectinload(Run.claims),
                selectinload(Run.traces),
            ],
        )
        if not run:
            raise HTTPException(status_code=404, detail="run not found")
        return RunOut(
            id=run.id,
            created_at=run.created_at,
            status=run.status,
            input_kind=run.input_kind,
            input_text=run.input_text,
            settings=RunSettings.model_validate(run.settings_json or {}),
            subject=run.subject,
            outcome=run.outcome,
            sentiment=run.sentiment,
            summary=run.summary,
            overall_score=run.overall_score,
            spans=[
                SourceSpanOut(id=sp.id, index=sp.index, text=sp.text, used=sp.used)
                for sp in sorted(run.spans, key=lambda x: x.index)
            ],
            claims=[
                ClaimOut(
                    index=c.index,
                    text=c.text,
                    confidence=c.confidence,
                    sources=c.source_span_ids,
                )
                for c in sorted(run.claims, key=lambda x: x.index)
            ],
            traces=[
                AgentTraceOut(
                    agent_id=t.agent_id,
                    status_message=t.status_message,
                    duration_ms=t.duration_ms,
                    output=t.output_json,
                )
                for t in run.traces
            ],
        )


@router.get("/runs/{run_id}/eval", response_model=EvalOut)
async def get_eval(run_id: str) -> EvalOut:
    async with session_scope() as s:
        run = await s.get(Run, run_id, options=[selectinload(Run.eval_results)])
        if not run:
            raise HTTPException(status_code=404, detail="run not found")
        return EvalOut(
            run_id=run.id,
            overall_score=run.overall_score or 0.0,
            metrics=[
                EvalMetricOut(
                    id=m.metric_id,
                    label=m.label,
                    value=m.value,
                    target=m.target,
                    direction=m.direction,
                    explanation=m.explanation,
                )
                for m in run.eval_results
            ],
        )


@router.post("/runs/{run_id}/eval")
async def re_evaluate(run_id: str, background: BackgroundTasks) -> dict:
    async with session_scope() as s:
        run = await s.get(Run, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="run not found")
        if not run.summary:
            raise HTTPException(status_code=409, detail="run has no summary yet")
    background.add_task(run_evaluation, run_id)
    return {"ok": True}


@router.get("/runs/{run_id}/pdf")
async def download_pdf(run_id: str) -> Response:
    from ..services.pdf import PDFUnavailableError, render_summary_pdf

    async with session_scope() as s:
        run = await s.get(Run, run_id, options=[selectinload(Run.claims)])
        if not run or not run.summary:
            raise HTTPException(status_code=404, detail="summary not ready")
        try:
            pdf_bytes = render_summary_pdf(run, sorted(run.claims, key=lambda c: c.index))
        except PDFUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
    headers = {"Content-Disposition": f'attachment; filename="summary_{run_id}.pdf"'}
    return Response(content=pdf_bytes, media_type="application/pdf", headers=headers)


@router.get("/sample")
async def sample_text() -> dict:
    return {"text": SAMPLE_TRANSCRIPT}
