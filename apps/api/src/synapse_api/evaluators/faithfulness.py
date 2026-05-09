from ._base import EvalContext, Evaluator


class FaithfulnessEvaluator(Evaluator):
    id = "faith"
    label = "Faithfulness"
    target = 0.90
    system_extra = (
        "You are a Faithfulness judge. Score the share of summary claims that are "
        "directly supported by the source. 1.0 = every claim is grounded; 0.0 = "
        "every claim hallucinated."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        user = self.base_user(ctx) + (
            f"<spans>\n{ctx.spans_text}\n</spans>\n\n"
            "Score in 0..1. Briefly justify."
        )
        out = await self.judge(ctx, user)
        return out.value, out.explanation
