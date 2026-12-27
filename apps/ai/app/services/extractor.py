"""Main invoice extraction pipeline."""

from __future__ import annotations

import base64
import json
import logging
import time

from ..config import get_settings
from ..schemas import (
    AICategorySuggestion,
    ExtractedInvoice,
    ExtractionAnomaly,
    ExtractionLineItem,
    ExtractionRequest,
    ExtractionResult,
)
from .mock_extractor import build_mock_extraction
from .openai_client import call_chat_completion, get_openai_client
from .pdf_render import render_pdf_to_images
from .prompts import EXTRACTION_SYSTEM_PROMPT, EXTRACTION_USER_PROMPT_TEMPLATE
from .storage import fetch_object_bytes
from .document_classifier import classify_document
from .document_validator import filter_anomalies_for_kind, validate_for_kind

logger = logging.getLogger(__name__)


def _hint_extra(h: PaymentHeadHint | SubHeadHint) -> str:
    parts: list[str] = []
    if h.vendor_patterns:
        parts.append(f"vendors: {', '.join(h.vendor_patterns[:8])}")
    if h.keywords:
        parts.append(f"keywords: {', '.join(h.keywords[:10])}")
    return f" ({'; '.join(parts)})" if parts else ""


def _normalize_category_suggestions(
    payment_heads: list,
    cats: list[AICategorySuggestion],
) -> list[AICategorySuggestion]:
    """Map LLM names/codes to the tenant chart; fill missing sub-head codes."""
    if not payment_heads or not cats:
        return cats
    head_by_code = {h.code: h for h in payment_heads}
    head_by_name = {h.name.lower(): h for h in payment_heads}
    out: list[AICategorySuggestion] = []
    for c in cats:
        h = head_by_code.get(c.payment_head_code) or head_by_name.get(
            (c.payment_head_name or "").lower()
        )
        if not h:
            out.append(c)
            continue
        subs = list(h.sub_heads or [])
        sub_code = c.sub_head_code
        sub_name = c.sub_head_name
        if subs:
            if sub_code:
                match = next((s for s in subs if s.code == sub_code), None)
                if match:
                    sub_code = match.code
                    sub_name = match.name
            elif sub_name:
                match = next((s for s in subs if s.name.lower() == sub_name.lower()), None)
                if match:
                    sub_code = match.code
                    sub_name = match.name
            elif len(subs) == 1:
                sub_code = subs[0].code
                sub_name = subs[0].name
        out.append(
            AICategorySuggestion(
                paymentHeadCode=h.code,
                paymentHeadName=h.name,
                subHeadCode=sub_code,
                subHeadName=sub_name,
                reason=c.reason,
                confidence=c.confidence,
            )
        )
    return out


def _build_heads_block(req: ExtractionRequest) -> str:
    if not req.payment_heads:
        return "(none configured — propose your best guess as a free-form name)"
    lines: list[str] = []
    for h in req.payment_heads:
        lines.append(f"- {h.code} :: {h.name}{_hint_extra(h)}")
        for s in h.sub_heads or []:
            lines.append(f"    - {s.code} :: {s.name}{_hint_extra(s)}")
    return "\n".join(lines)


def _build_image_parts(image_bytes_list: list[bytes]) -> list[dict]:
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


def _fetch_and_prepare_image_parts(req: ExtractionRequest) -> list[dict]:
    raw = fetch_object_bytes(req.storage_key)
    mime = (req.mime_type or "").lower()
    images: list[bytes]
    if mime.startswith("image/"):
        images = [raw]
    elif mime == "application/pdf" or req.file_name.lower().endswith(".pdf"):
        images = render_pdf_to_images(raw, max_pages=3)
    else:
        # Best-effort: try PDF render first, fall back to raw
        try:
            images = render_pdf_to_images(raw, max_pages=3)
        except Exception:  # noqa: BLE001
            images = [raw]
    return _build_image_parts(images)


def _parse_openai_json(content: str) -> dict:
    content = content.strip()
    # The model occasionally wraps JSON in markdown fences despite instructions
    if content.startswith("```"):
        content = content.strip("`")
        if content.lower().startswith("json"):
            content = content[4:]
    return json.loads(content)


def _result_from_payload(req: ExtractionRequest, payload: dict, latency_ms: int,
                        tokens: int | None) -> ExtractionResult:
    settings = get_settings()
    invoice = ExtractedInvoice.model_validate(payload.get("invoice", {}))
    from .currency import normalize_invoice_currency

    invoice = normalize_invoice_currency(invoice)
    field_conf = payload.get("fieldConfidence", {}) or {}
    overall = float(payload.get("overallConfidence") or 0.0)
    raw_anomalies = payload.get("anomalies") or []
    anomalies: list[ExtractionAnomaly] = []
    for a in raw_anomalies:
        try:
            anomalies.append(ExtractionAnomaly.model_validate(a))
        except Exception:  # noqa: BLE001
            continue
    reasoning = str(payload.get("reasoning") or "")
    kind, kind_conf = classify_document(req.file_name, reasoning)
    anomalies = filter_anomalies_for_kind(anomalies, kind)
    anomalies.extend(validate_for_kind(kind, invoice))

    raw_cats = payload.get("categorySuggestions") or []
    cats: list[AICategorySuggestion] = []
    for c in raw_cats:
        try:
            cats.append(AICategorySuggestion.model_validate(c))
        except Exception:  # noqa: BLE001
            continue
    cats = _normalize_category_suggestions(req.payment_heads, cats)

    return ExtractionResult(
        documentId=req.document_id,
        invoice=invoice,
        documentKind=kind,
        documentKindConfidence=kind_conf,
        fieldConfidence=field_conf,
        overallConfidence=overall if overall > 0 else 0.85,
        anomalies=anomalies,
        categorySuggestions=cats,
        reasoning=str(payload.get("reasoning") or "")[:1000],
        model=settings.OPENAI_VISION_MODEL,
        latencyMs=latency_ms,
        tokensUsed=tokens,
    )


def run_extraction(req: ExtractionRequest) -> ExtractionResult:
    settings = get_settings()
    started = time.time()

    if get_openai_client() is None:
        logger.warning("OpenAI unavailable; using mock extractor")
        return build_mock_extraction(req.document_id, req.file_name, req.payment_heads)

    try:
        image_parts = _fetch_and_prepare_image_parts(req)
    except Exception as e:  # noqa: BLE001
        logger.exception("failed to fetch/prepare document for extraction")
        if settings.USE_MOCK_AI_FALLBACK:
            res = build_mock_extraction(req.document_id, req.file_name, req.payment_heads)
            res.anomalies.append(
                ExtractionAnomaly(
                    type="LOW_CONFIDENCE",
                    severity="MEDIUM",
                    message=f"Document fetch failed ({e}); demo fallback used.",
                )
            )
            return res
        raise

    heads_block = _build_heads_block(req)
    user_prompt = EXTRACTION_USER_PROMPT_TEMPLATE.format(payment_heads_block=heads_block)

    messages = [
        {"role": "system", "content": EXTRACTION_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": [{"type": "text", "text": user_prompt}, *image_parts],
        },
    ]

    try:
        result = call_chat_completion(
            model=settings.OPENAI_VISION_MODEL,
            messages=messages,
            response_format={"type": "json_object"},
            temperature=0.1,
            max_tokens=2500,
        )
        payload = _parse_openai_json(result["content"])
        latency_ms = int((time.time() - started) * 1000)
        return _result_from_payload(
            req, payload, latency_ms, result["usage"].get("total_tokens")
        )
    except Exception as e:  # noqa: BLE001
        logger.exception("openai extraction failed; falling back to mock")
        if settings.USE_MOCK_AI_FALLBACK:
            res = build_mock_extraction(req.document_id, req.file_name, req.payment_heads)
            res.anomalies.append(
                ExtractionAnomaly(
                    type="LOW_CONFIDENCE",
                    severity="MEDIUM",
                    message=f"AI call failed ({type(e).__name__}); mock fallback used.",
                )
            )
            return res
        raise
