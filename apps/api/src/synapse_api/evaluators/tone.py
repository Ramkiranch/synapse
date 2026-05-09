from ._base import EvalContext, Evaluator


class ToneEvaluator(Evaluator):
    id = "tone"
    label = "Tone match"
    target = 0.85
    system_extra = (
        "You are a Tone judge. Score how well the summary preserves the source's "
        "sentiment and register (formal/informal, supportive/clinical, etc.). "
        "1.0 = perfect match; 0.0 = wildly different tone."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        out = await self.judge(ctx, self.base_user(ctx) + "Score in 0..1. Note any drift.")
        return out.value, out.explanation
