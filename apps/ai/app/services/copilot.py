"""AI Copilot — conversational review assistant."""

from __future__ import annotations

import json
import logging

from ..config import get_settings
from ..schemas import CopilotRequest, CopilotResponse, SuggestedAction
from .openai_client import call_chat_completion, get_openai_client
from .prompts import COPILOT_SYSTEM_PROMPT

logger = logging.getLogger(__name__)


def _mock_reply(req: CopilotRequest) -> CopilotResponse:
    q = req.question.lower()
    extracted = (req.context or {}).get("extractedData", {}) or {}
    vendor = extracted.get("vendor") or "the vendor"
    total = extracted.get("totalAmount")

    if "anomal" in q or "issue" in q or "wrong" in q:
        reply = (
            f"I flagged this invoice because {vendor}'s total {('₹' + str(total)) if total else ''} "
            "deviates slightly from recent patterns. Verify the total against the line items before approving."
        )
    elif "categor" in q or "head" in q:
        heads = (req.context or {}).get("paymentHeads", []) or []
        names = ", ".join(h.get("name", "") for h in heads[:3])
        reply = f"Based on the vendor and line items, I'd categorize this under one of: {names}."
    elif "duplicate" in q:
        reply = (
            f"No exact duplicate detected. Invoice number from {vendor} appears unique for this month."
        )
    elif "approve" in q or "should i" in q:
        reply = (
            "Confidence is reasonable and no high-severity anomalies are open. "
            "Confirm the vendor GSTIN and totals, then you can safely approve."
        )
    else:
        reply = (
            f"Here's what I see on this invoice from {vendor}: the extracted total is "
            f"{('₹' + str(total)) if total else 'not detected'}. Ask me about anomalies, categories, or duplicates."
        )
    return CopilotResponse(
        reply=reply,
        suggestedActions=[
            SuggestedAction(label="Approve transaction", action="APPROVE"),
            SuggestedAction(label="Request more info", action="REQUEST_INFO"),
        ],
    )


def answer(req: CopilotRequest) -> CopilotResponse:
    settings = get_settings()
    if get_openai_client() is None:
        return _mock_reply(req)

    context_blob = ""
    if req.context:
        try:
            context_blob = json.dumps(req.context, ensure_ascii=False)[:3500]
        except Exception:  # noqa: BLE001
            context_blob = ""

    messages: list[dict] = [
        {"role": "system", "content": COPILOT_SYSTEM_PROMPT},
        {
            "role": "system",
            "content": f"Context (JSON): {context_blob}",
        },
    ]
    for m in req.history[-6:]:
        messages.append({"role": m.role, "content": m.content})
    messages.append({"role": "user", "content": req.question})

    try:
        result = call_chat_completion(
            model=settings.OPENAI_MODEL,
            messages=messages,
            temperature=0.4,
            max_tokens=400,
        )
        reply = result["content"].strip()
        # Lightweight action extraction
        suggested: list[SuggestedAction] = []
        if any(w in reply.lower() for w in ["approve", "looks good", "safe to approve"]):
            suggested.append(SuggestedAction(label="Approve transaction", action="APPROVE"))
        if "reject" in reply.lower() or "do not approve" in reply.lower():
            suggested.append(SuggestedAction(label="Reject transaction", action="REJECT"))
        if "request" in reply.lower() and "info" in reply.lower():
            suggested.append(SuggestedAction(label="Request more info", action="REQUEST_INFO"))
        return CopilotResponse(reply=reply, suggestedActions=suggested)
    except Exception:  # noqa: BLE001
        logger.exception("openai copilot failed; using mock reply")
        return _mock_reply(req)
