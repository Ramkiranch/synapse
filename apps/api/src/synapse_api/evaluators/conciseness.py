from ._base import EvalContext, Evaluator


class ConcisenessEvaluator(Evaluator):
    id = "concise"
    label = "Conciseness"
    target = 0.70
    system_extra = (
        "You are a Conciseness judge. Score the tradeoff between compression ratio "
        "and information retention. 1.0 = maximum useful information per word with "
        "no redundancy; 0.0 = either bloated or so terse that meaning is lost."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        out = await self.judge(ctx, self.base_user(ctx) + "Score in 0..1. One-line justification.")
        return out.value, out.explanation
