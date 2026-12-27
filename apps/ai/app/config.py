from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _env_files() -> tuple[str, ...]:
    """Resolve monorepo .env locally; in Docker rely on injected environment only."""
    here = Path(__file__).resolve()
    found: list[str] = []
    for parent in here.parents:
        candidate = parent / ".env"
        if candidate.is_file():
            found.append(str(candidate))
            break
    cwd_env = Path(".env")
    if cwd_env.is_file():
        found.append(str(cwd_env))
    return tuple(dict.fromkeys(found))


class Settings(BaseSettings):
    """Centralized configuration loaded from environment / .env file."""

    model_config = SettingsConfigDict(
        env_file=_env_files() or None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Service
    AI_HOST: str = "0.0.0.0"
    AI_PORT: int = 8001
    AI_INTERNAL_TOKEN: str = "internal_service_token_change_me"
    LOG_LEVEL: str = "INFO"

    # OpenAI
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o"
    OPENAI_VISION_MODEL: str = "gpt-4o"
    OPENAI_TIMEOUT_S: int = 60

    # S3 / MinIO
    S3_ENDPOINT: str = "http://localhost:9000"
    S3_PUBLIC_ENDPOINT: str = "http://localhost:9000"
    S3_REGION: str = "us-east-1"
    S3_ACCESS_KEY: str = "finbridge"
    S3_SECRET_KEY: str = "finbridge_dev_secret"
    S3_BUCKET: str = "finbridge-documents"
    S3_FORCE_PATH_STYLE: bool = True

    # Demo / mock fallbacks — used when OPENAI_API_KEY is missing
    USE_MOCK_AI_FALLBACK: bool = True


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
