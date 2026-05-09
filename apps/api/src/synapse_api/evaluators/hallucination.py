from ._base import EvalContext, Evaluator


class HallucinationEvaluator(Evaluator):
    id = "halluc"
    label = "Hallucination"
    target = 0.05
    direction = "down"
    system_extra = (
        "You are a Hallucination judge. Score the share of summary claims that are "
        "NOT supported by the source. 0.0 = nothing hallucinated (best); 1.0 = "
        "everything fabricated (worst). Lower is better."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        user = self.base_user(ctx) + (
            f"<spans>\n{ctx.spans_text}\n</spans>\n\n"
            "Score in 0..1. List any claims that are not supported."
        )
        out = await self.judge(ctx, user)
        return out.value, out.explanation
