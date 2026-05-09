from functools import lru_cache

from anthropic import AsyncAnthropicBedrock

from .settings import get_settings


@lru_cache
def client() -> AsyncAnthropicBedrock:
    """Bedrock client. Auth resolves through boto3's default chain (env vars
    AWS_*, then ~/.aws/credentials when an AWS_PROFILE is set, then IAM role
    if running on EC2/ECS/EKS).

    For local Docker, ~/.aws is mounted read-only into /root/.aws and
    AWS_PROFILE is forwarded via docker-compose.yml.
    """

    s = get_settings()
    return AsyncAnthropicBedrock(
        aws_region=s.aws_region,
        aws_profile=s.aws_profile or None,
    )


def system_with_cached_source(source: str, agent_prompt: str) -> list[dict]:
    """Build a `system=` payload that pins the source text at the cacheable prefix.

    All 6 agents in one run share the same source bytes, so placing the source
    first with `cache_control: ephemeral` means agents 2..6 hit the cache.
    The agent-specific prompt follows after the breakpoint and is recomputed
    each call (cheap — it's small).

    Bedrock supports the same `cache_control` block-level marker as the
    direct Anthropic API.
    """

    return [
        {
            "type": "text",
            "text": f"<source>\n{source}\n</source>",
            "cache_control": {"type": "ephemeral"},
        },
        {"type": "text", "text": agent_prompt},
    ]
