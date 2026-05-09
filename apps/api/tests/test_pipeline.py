"""End-to-end pipeline test with the Anthropic client mocked.

Verifies that:
  - All 6 agents run in order (start → done)
  - Streaming agents emit summary.append events
  - run.done is the terminal event
  - The final Run row has summary, claims, and source spans persisted
"""
import asyncio
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest

from synapse_api import eventbus
from synapse_api.db import session_scope
from synapse_api.models import Claim, Run, SourceSpan
from synapse_api.pipelines.summarize import run_pipeline
from synapse_api.schemas import (
    EditorOutput,
    EditorSentence,
    ExtractedClaim,
    ExtractorOutput,
    FactCheckOutput,
    FactCheckResult,
    ToneAuditOutput,
)


SAMPLE = (
    "Customer reports recurring router disconnects since Tuesday. "
    "Power-cycling did not help. Diagnostics show 11 self-reboots in 48 hours, "
    "indicating hardware fault. Agent dispatched a Wi-Fi 6 replacement under "
    "warranty for Thursday delivery, plus a two-day service credit."
)


def _make_parsed(model_obj):
    """Mock object that mirrors anthropic's `messages.parse` return shape."""
    return MagicMock(parsed_output=model_obj)


def _make_stream_ctx(text_chunks: list[str]):
    """Mock async context manager that yields text chunks like messages.stream."""

    class FakeStream:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        @property
        def text_stream(self):
            async def gen():
                for c in text_chunks:
                    yield c
            return gen()

    return FakeStream()


@pytest.mark.asyncio
async def test_pipeline_orders_events_and_persists(isolated_db, monkeypatch):
    # Seed a run row
    run_id = "R-TEST"
    async with session_scope() as s:
        s.add(
            Run(
                id=run_id,
                created_at=datetime.now(timezone.utc),
                input_kind="text",
                input_text=SAMPLE,
                source=SAMPLE,
                settings_json={"length": "medium", "style": "bullets", "audience": "qa"},
            )
        )

    # Mock anthropic client
    extractor_out = ExtractorOutput(
        entities=["customer", "agent", "router"],
        intents=["resolve disconnect"],
        claims=[
            ExtractedClaim(text="router disconnects since Tuesday", span_ids=[1]),
            ExtractedClaim(text="11 self-reboots in 48h", span_ids=[3]),
        ],
        subject="Router replacement",
    )
    fact_out = FactCheckOutput(
        results=[
            FactCheckResult(sentence_index=1, supported=True, confidence=0.95, source_ids=[1]),
            FactCheckResult(sentence_index=2, supported=True, confidence=0.92, source_ids=[2, 3]),
        ]
    )
    tone_out = ToneAuditOutput(
        sentiment_source="frustrated → relieved",
        sentiment_summary="neutral → positive",
        register_match=0.93,
        sentiment_match=0.91,
        notes="",
    )
    editor_out = EditorOutput(
        subject="Recurring router disconnects · warranty replacement",
        outcome="Resolved",
        sentiment="Neutral → Positive",
        sentences=[
            EditorSentence(text="Customer reported recurring disconnects.", confidence=0.97, sources=[1]),
            EditorSentence(text="Replacement Wi-Fi 6 unit dispatched.", confidence=0.91, sources=[2, 3]),
        ],
    )

    parse_mock = AsyncMock(side_effect=[
        _make_parsed(extractor_out),  # extractor
        _make_parsed(fact_out),       # fact-checker
        _make_parsed(tone_out),       # tone auditor
        _make_parsed(editor_out),     # editor
    ])
    stream_mock = MagicMock(return_value=_make_stream_ctx([
        "Customer reported recurring disconnects.\n",
        "Replacement Wi-Fi 6 unit dispatched.\n",
    ]))

    fake_messages = MagicMock()
    fake_messages.parse = parse_mock
    fake_messages.stream = stream_mock

    fake_client = MagicMock()
    fake_client.messages = fake_messages

    monkeypatch.setattr("synapse_api.claude.client", lambda: fake_client)
    # Same module is imported in different agents
    import synapse_api.agents.extractor as ext_mod
    import synapse_api.agents.summarizer as sum_mod
    import synapse_api.agents.factchecker as fc_mod
    import synapse_api.agents.tone_auditor as tone_mod
    import synapse_api.agents.editor as ed_mod
    for mod in (ext_mod, sum_mod, fc_mod, tone_mod, ed_mod):
        monkeypatch.setattr(mod, "client", lambda: fake_client)

    # Subscribe to the event bus before running
    queue = eventbus.subscribe(run_id)
    events: list = []

    async def collect():
        while True:
            payload = await queue.get()
            events.append(payload)
            if payload["event"] in ("run.done", "run.error"):
                return

    collector = asyncio.create_task(collect())
    await run_pipeline(run_id)
    await asyncio.wait_for(collector, timeout=5)

    # Verify event order: each agent emits start then done, in pipeline order.
    starts = [e["data"]["agent_id"] for e in events if e["event"] == "agent.start"]
    dones = [e["data"]["agent_id"] for e in events if e["event"] == "agent.done"]
    assert starts == ["ingest", "extract", "summarize", "fact", "tone", "critic"], starts
    assert dones == starts, dones

    # Streamed sentences appeared as summary.append events
    appended = [e for e in events if e["event"] == "summary.append"]
    assert len(appended) == 2
    assert appended[0]["data"]["text"].startswith("Customer reported")

    # Terminal event
    assert events[-1]["event"] == "run.done"

    # DB persistence
    async with session_scope() as s:
        run = await s.get(Run, run_id)
        assert run is not None
        assert run.status == "done"
        assert "Replacement" in run.summary
        assert run.subject.startswith("Recurring router")

        from sqlalchemy import select
        claims = (await s.execute(select(Claim).where(Claim.run_id == run_id))).scalars().all()
        spans = (await s.execute(select(SourceSpan).where(SourceSpan.run_id == run_id))).scalars().all()
        assert len(claims) == 2
        assert len(spans) >= 1
        # Spans referenced by the editor should be marked used
        used = {sp.index: sp.used for sp in spans}
        assert any(used.values())
