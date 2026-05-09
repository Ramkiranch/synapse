from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # AWS Bedrock auth — boto3 reads AWS_ACCESS_KEY_ID/SECRET if present;
    # otherwise it uses the named profile from ~/.aws/credentials.
    aws_region: str = "us-east-1"
    aws_profile: str = ""  # empty = boto3 default chain

    database_url: str = "sqlite+aiosqlite:///./synapse.db"
    cors_origins: str = "http://localhost:3000"

    # Bedrock model IDs. Cross-region inference profiles ("us." prefix) work
    # for any us-* region. Override via env if your account uses different
    # IDs or you're outside the US partition.
    agent_model: str = "us.anthropic.claude-sonnet-4-5-20250929-v1:0"
    evaluator_model: str = "us.anthropic.claude-haiku-4-5-20251001-v1:0"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
