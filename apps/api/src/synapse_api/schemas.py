from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class RunSettings(BaseModel):
    length: Literal["short", "medium", "long"] = "medium"
    style: Literal["bullets", "prose", "exec", "tldr"] = "bullets"
    audience: Literal["qa", "mgr", "research"] = "qa"


class CreateRunRequest(BaseModel):
    input_kind: Literal["text", "url"] = "text"
    input_text: str = Field(..., min_length=1, max_length=200_000)
    settings: RunSettings = RunSettings()


class CreateRunResponse(BaseModel):
    run_id: str


class SourceSpanOut(BaseModel):
    id: int
    index: int
    text: str
    used: bool


class ClaimOut(BaseModel):
    index: int
    text: str
    confidence: float
    sources: list[int]


class AgentTraceOut(BaseModel):
    agent_id: str
    status_message: str
    duration_ms: int
    output: dict


class RunOut(BaseModel):
    id: str
    created_at: datetime
    status: str
    input_kind: str
    input_text: str  # the original text or URL the user submitted
    settings: RunSettings
    subject: str
    outcome: str
    sentiment: str
    summary: str
    overall_score: float | None = None
    spans: list[SourceSpanOut] = []
    claims: list[ClaimOut] = []
    traces: list[AgentTraceOut] = []


class EvalMetricOut(BaseModel):
    id: str
    label: str
    value: float
    target: float
    direction: Literal["up", "down"] = "up"
    explanation: str = ""


class EvalOut(BaseModel):
    run_id: str
    overall_score: float
    metrics: list[EvalMetricOut]


class RunListItem(BaseModel):
    id: str
    created_at: datetime
    status: str
    subject: str
    metrics: dict[str, float] = {}


# ─── Pipeline structured outputs (for messages.parse) ─────────────────

class IngestSpan(BaseModel):
    index: int = Field(..., ge=1)
    text: str


class IngestorOutput(BaseModel):
    spans: list[IngestSpan]


class ExtractedClaim(BaseModel):
    text: str
    span_ids: list[int] = Field(default_factory=list)


class ExtractorOutput(BaseModel):
    entities: list[str] = Field(default_factory=list)
    intents: list[str] = Field(default_factory=list)
    claims: list[ExtractedClaim]
    subject: str = ""


class FactCheckResult(BaseModel):
    sentence_index: int
    supported: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    source_ids: list[int] = Field(default_factory=list)
    note: str = ""


class FactCheckOutput(BaseModel):
    results: list[FactCheckResult]


class ToneAuditOutput(BaseModel):
    sentiment_source: str = ""
    sentiment_summary: str = ""
    register_match: float = Field(..., ge=0.0, le=1.0)
    sentiment_match: float = Field(..., ge=0.0, le=1.0)
    notes: str = ""


class EditorSentence(BaseModel):
    text: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    sources: list[int] = Field(default_factory=list)


class EditorOutput(BaseModel):
    subject: str
    outcome: str = "Resolved"
    sentiment: str = "Neutral"
    sentences: list[EditorSentence]


class MetricJudgeOutput(BaseModel):
    value: float = Field(..., ge=0.0, le=1.0)
    explanation: str = ""
