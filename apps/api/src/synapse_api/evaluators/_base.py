from abc import ABC, abstractmethod
from dataclasses import dataclass

from .. import eventbus
from ..claude import client, system_with_cached_source
from ..prompts import SYSTEM_BASE
from ..schemas import MetricJudgeOutput
from ..settings import get_settings


@dataclass
class EvalContext:
    run_id: str
    source: str
    summary: str
    spans_text: str  # already-formatted "S01: ..." spans


class Evaluator(ABC):
    id: str = ""
    label: str = ""
    target: float = 0.8
    direction: str = "up"  # "up" or "down"
    system_extra: str = ""

    async def emit_metric(self, ctx: EvalContext, value: float, explanation: str) -> None:
        await eventbus.publish(ctx.run_id, "eval.metric", {
            "id": self.id,
            "label": self.label,
            "value": value,
            "target": self.target,
            "direction": self.direction,
            "explanation": explanation,
        })

    async def judge(self, ctx: EvalContext, user: str) -> MetricJudgeOutput:
        agent_prompt = SYSTEM_BASE + "\n\n" + self.system_extra
        msg = await client().messages.parse(
            model=get_settings().evaluator_model,
            max_tokens=512,
            system=system_with_cached_source(ctx.source, agent_prompt),
            messages=[{"role": "user", "content": user}],
            output_format=MetricJudgeOutput,
        )
        return msg.parsed_output

    def base_user(self, ctx: EvalContext) -> str:
        return f"<summary>\n{ctx.summary}\n</summary>\n\n"

    @abstractmethod
    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        ...
