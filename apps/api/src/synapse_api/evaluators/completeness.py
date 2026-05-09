from ._base import EvalContext, Evaluator


class CompletenessEvaluator(Evaluator):
    id = "complete"
    label = "Completeness"
    target = 0.80
    system_extra = (
        "You are a Completeness judge. Score the share of source key points present "
        "in the summary. 1.0 = nothing important is missing; 0.0 = the summary "
        "drops every key point."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        out = await self.judge(ctx, self.base_user(ctx) + "Score in 0..1. Note any missing key points.")
        return out.value, out.explanation
