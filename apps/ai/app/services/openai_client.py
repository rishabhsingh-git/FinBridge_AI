"""Thin OpenAI client wrapper with retry/backoff."""

from __future__ import annotations

import logging
from functools import lru_cache

from openai import OpenAI
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from ..config import get_settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_openai_client() -> OpenAI | None:
    s = get_settings()
    if not s.OPENAI_API_KEY:
        logger.warning("OPENAI_API_KEY not set — OpenAI client unavailable")
        return None
    return OpenAI(api_key=s.OPENAI_API_KEY, timeout=float(s.OPENAI_TIMEOUT_S))


class OpenAIError(Exception):
    pass


@retry(
    reraise=True,
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=0.5, min=1, max=8),
    retry=retry_if_exception_type(Exception),
)
def call_chat_completion(*, model: str, messages: list[dict], response_format: dict | None = None,
                         temperature: float = 0.1, max_tokens: int = 2000) -> dict:
    client = get_openai_client()
    if client is None:
        raise OpenAIError("OpenAI client unavailable")
    kwargs: dict = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if response_format:
        kwargs["response_format"] = response_format
    completion = client.chat.completions.create(**kwargs)
    return {
        "content": completion.choices[0].message.content or "",
        "usage": {
            "prompt_tokens": completion.usage.prompt_tokens if completion.usage else None,
            "completion_tokens": completion.usage.completion_tokens if completion.usage else None,
            "total_tokens": completion.usage.total_tokens if completion.usage else None,
        },
    }
