from .base import AGENTS, Agent, AgentContext
from .editor import EditorAgent
from .extractor import ExtractorAgent
from .factchecker import FactCheckerAgent
from .ingestor import IngestorAgent
from .summarizer import SummarizerAgent
from .tone_auditor import ToneAuditorAgent

PIPELINE: list[type[Agent]] = [
    IngestorAgent,
    ExtractorAgent,
    SummarizerAgent,
    FactCheckerAgent,
    ToneAuditorAgent,
    EditorAgent,
]

__all__ = [
    "AGENTS",
    "PIPELINE",
    "Agent",
    "AgentContext",
    "EditorAgent",
    "ExtractorAgent",
    "FactCheckerAgent",
    "IngestorAgent",
    "SummarizerAgent",
    "ToneAuditorAgent",
]
