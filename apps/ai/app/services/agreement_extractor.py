"""Agreement extraction pipeline — extracts onboarding data from signed
FinBridge subscription agreement PDFs."""

from __future__ import annotations

import base64
import json
import logging
import time

from ..config import get_settings
from ..schemas import (
    AgreementExtractionRequest,
    AgreementExtractionResult,
    AgreementField,
    AgreementSelectedPlan,
)
from .openai_client import call_chat_completion, get_openai_client
from .pdf_render import render_pdf_to_images
from .prompts import AGREEMENT_SYSTEM_PROMPT, AGREEMENT_USER_PROMPT
from .storage import fetch_object_bytes

logger = logging.getLogger(__name__)


def _image_parts(image_bytes_list: list[bytes]) -> list[dict]:
    parts: list[dict] = []
    for b in image_bytes_list:
        b64 = base64.b64encode(b).decode("ascii")
        parts.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{b64}", "detail": "high"},
            }
        )
    return parts


def _fetch_pages(req: AgreementExtractionRequest) -> list[dict]:
    raw = fetch_object_bytes(req.storage_key)
    mime = (req.mime_type or "").lower()
    if mime.startswith("image/"):
        return _image_parts([raw])
    if mime == "application/pdf" or req.file_name.lower().endswith(".pdf"):
        return _image_parts(render_pdf_to_images(raw, max_pages=4))
    # Best-effort: try PDF render first
    try:
        return _image_parts(render_pdf_to_images(raw, max_pages=4))
    except Exception:  # noqa: BLE001
        return _image_parts([raw])


def _parse_json(content: str) -> dict:
    content = content.strip()
    if content.startswith("```"):
        content = content.strip("`")
        if content.lower().startswith("json"):
            content = content[4:]
    return json.loads(content)


def _field(payload: dict, key: str) -> AgreementField:
    raw = payload.get(key) or {}
    if not isinstance(raw, dict):
        return AgreementField(value=None, confidence=0.0)
    val = raw.get("value")
    conf = raw.get("confidence")
    return AgreementField(
        value=str(val) if isinstance(val, str) and val.strip() else None,
        confidence=float(conf) if isinstance(conf, (int, float)) else 0.0,
    )


def _selected_plan(payload: dict) -> AgreementSelectedPlan:
    raw = payload.get("selectedPlan") or {}
    if not isinstance(raw, dict):
        return AgreementSelectedPlan()
    val = raw.get("value")
    conf = raw.get("confidence")
    if isinstance(val, str):
        norm = val.strip().upper()
        if norm in ("STARTER", "GROWTH", "ENTERPRISE"):
            return AgreementSelectedPlan(
                value=norm,  # type: ignore[arg-type]
                confidence=float(conf) if isinstance(conf, (int, float)) else 0.0,
            )
    return AgreementSelectedPlan()


def _mock_result(req: AgreementExtractionRequest, model: str) -> AgreementExtractionResult:
    """Returned when OpenAI is unavailable — keeps the demo flow runnable."""
    return AgreementExtractionResult(
        firmName=AgreementField(value=None, confidence=0.0),
        businessAddress=AgreementField(value=None, confidence=0.0),
        gstNumber=AgreementField(value=None, confidence=0.0),
        selectedPlan=AgreementSelectedPlan(value="GROWTH", confidence=0.4),
        primaryAdminName=AgreementField(value=None, confidence=0.0),
        primaryAdminEmail=AgreementField(value=None, confidence=0.0),
        signaturePresent=True,
        signatureConfidence=0.55,
        overallConfidence=0.45,
        reasoning="Mock extraction — OpenAI unavailable. Defaulting plan to GROWTH.",
        model=f"{model} (mock)",
        latencyMs=0,
    )


def run_agreement_extraction(req: AgreementExtractionRequest) -> AgreementExtractionResult:
    settings = get_settings()
    started = time.time()

    if get_openai_client() is None:
        logger.warning("OpenAI unavailable; using mock agreement extractor")
        return _mock_result(req, settings.OPENAI_VISION_MODEL)

    try:
        image_parts = _fetch_pages(req)
    except Exception as e:  # noqa: BLE001
        logger.exception("failed to fetch/prepare agreement for extraction")
        if settings.USE_MOCK_AI_FALLBACK:
            res = _mock_result(req, settings.OPENAI_VISION_MODEL)
            res.reasoning = f"Document fetch failed ({e}); mock fallback used."
            return res
        raise

    messages = [
        {"role": "system", "content": AGREEMENT_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": [{"type": "text", "text": AGREEMENT_USER_PROMPT}, *image_parts],
        },
    ]

    try:
        result = call_chat_completion(
            model=settings.OPENAI_VISION_MODEL,
            messages=messages,
            response_format={"type": "json_object"},
            temperature=0.0,
            max_tokens=1500,
        )
        payload = _parse_json(result["content"])
        latency_ms = int((time.time() - started) * 1000)
        return AgreementExtractionResult(
            firmName=_field(payload, "firmName"),
            businessAddress=_field(payload, "businessAddress"),
            gstNumber=_field(payload, "gstNumber"),
            selectedPlan=_selected_plan(payload),
            primaryAdminName=_field(payload, "primaryAdminName"),
            primaryAdminEmail=_field(payload, "primaryAdminEmail"),
            signaturePresent=bool(payload.get("signaturePresent")),
            signatureConfidence=float(payload.get("signatureConfidence") or 0.0),
            overallConfidence=float(payload.get("overallConfidence") or 0.0),
            reasoning=str(payload.get("reasoning") or "")[:1000],
            model=settings.OPENAI_VISION_MODEL,
            latencyMs=latency_ms,
        )
    except Exception as e:  # noqa: BLE001
        logger.exception("openai agreement extraction failed; falling back to mock")
        if settings.USE_MOCK_AI_FALLBACK:
            res = _mock_result(req, settings.OPENAI_VISION_MODEL)
            res.reasoning = f"AI call failed ({type(e).__name__}); mock fallback used."
            return res
        raise
