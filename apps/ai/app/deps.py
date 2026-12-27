from fastapi import Header, HTTPException, status

from .config import get_settings


async def require_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
    """Simple shared-secret guard between API and AI service."""
    settings = get_settings()
    if not x_internal_token or x_internal_token != settings.AI_INTERNAL_TOKEN:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid internal token",
        )
