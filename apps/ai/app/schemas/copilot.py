from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class CopilotMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class CopilotRequest(BaseModel):
    document_id: str = Field(alias="documentId")
    transaction_id: str | None = Field(default=None, alias="transactionId")
    history: list[CopilotMessage] = Field(default_factory=list)
    question: str
    context: dict[str, Any] | None = None

    model_config = {"populate_by_name": True}


class SuggestedAction(BaseModel):
    label: str
    action: str
    payload: Any | None = None


class CopilotResponse(BaseModel):
    reply: str
    suggested_actions: list[SuggestedAction] = Field(
        default_factory=list, alias="suggestedActions"
    )

    model_config = {"populate_by_name": True}
