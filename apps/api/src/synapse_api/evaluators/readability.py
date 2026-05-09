from ._base import EvalContext, Evaluator


class ReadabilityEvaluator(Evaluator):
    id = "read"
    label = "Readability"
    target = 0.60
    system_extra = (
        "You are a Readability judge. Score how readable the summary is for the "
        "intended audience. 1.0 = clear, well-structured, appropriately leveled; "
        "0.0 = jargon-heavy or rambling."
    )

    async def run(self, ctx: EvalContext) -> tuple[float, str]:
        out = await self.judge(ctx, self.base_user(ctx) + "Score in 0..1. Note any structural issues.")
        return out.value, out.explanation
