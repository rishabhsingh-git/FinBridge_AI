"""FinBridge AI service — FastAPI entrypoint.

Exposes a small REST surface that the Express API calls (server-to-server,
guarded by a shared internal token). All AI logic lives in `app/services/`;
this file is intentionally thin — route wiring, error shaping, logging.
"""

from __future__ import annotations

import logging
import time
import uuid

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .deps import require_internal_token
from .schemas import (
    AgreementExtractionRequest,
    AgreementExtractionResult,
    CopilotRequest,
    CopilotResponse,
    ExtractionRequest,
    ExtractionResult,
    MISDraftRequest,
    MISDraftResult,
)
from .services.agreement_extractor import run_agreement_extraction
from .services.copilot import answer as copilot_answer
from .services.extractor import run_extraction
from .services.mis_draft import run_mis_draft
from .services.openai_client import get_openai_client


logging.basicConfig(
    level=get_settings().LOG_LEVEL.upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("finbridge.ai")


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="FinBridge AI Service",
        description="OCR + LLM pipelines for invoice extraction and accountant copilot.",
        version="0.1.0",
        docs_url="/docs",
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def attach_request_id(request: Request, call_next):
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        started = time.time()
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("unhandled error req=%s path=%s", request_id, request.url.path)
            return JSONResponse(
                status_code=500,
                content={"ok": False, "error": {"code": "INTERNAL", "message": "AI service error"}},
                headers={"x-request-id": request_id},
            )
        elapsed_ms = int((time.time() - started) * 1000)
        response.headers["x-request-id"] = request_id
        logger.info(
            "%s %s -> %s (%dms) req=%s",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
            request_id,
        )
        return response

    @app.get("/health")
    async def health() -> dict:
        return {
            "ok": True,
            "service": "finbridge-ai",
            "model": settings.OPENAI_VISION_MODEL,
            "openai_configured": get_openai_client() is not None,
            "mock_fallback": settings.USE_MOCK_AI_FALLBACK,
        }

    @app.post(
        "/v1/extract",
        response_model=ExtractionResult,
        response_model_by_alias=True,
        dependencies=[Depends(require_internal_token)],
    )
    async def extract(body: ExtractionRequest) -> ExtractionResult:
        try:
            result = run_extraction(body)
            return result
        except Exception as e:  # noqa: BLE001
            logger.exception("extraction failed for document %s", body.document_id)
            raise HTTPException(
                status_code=502,
                detail={"code": "EXTRACTION_FAILED", "message": str(e)},
            ) from e

    @app.post(
        "/v1/agreements/extract",
        response_model=AgreementExtractionResult,
        response_model_by_alias=True,
        dependencies=[Depends(require_internal_token)],
    )
    async def agreement_extract(
        body: AgreementExtractionRequest,
    ) -> AgreementExtractionResult:
        try:
            return run_agreement_extraction(body)
        except Exception as e:  # noqa: BLE001
            logger.exception("agreement extraction failed for %s", body.agreement_id)
            raise HTTPException(
                status_code=502,
                detail={"code": "AGREEMENT_EXTRACTION_FAILED", "message": str(e)},
            ) from e

    @app.post(
        "/v1/mis/draft",
        response_model=MISDraftResult,
        response_model_by_alias=True,
        dependencies=[Depends(require_internal_token)],
    )
    async def mis_draft(body: MISDraftRequest) -> MISDraftResult:
        try:
            return run_mis_draft(body)
        except Exception as e:  # noqa: BLE001
            logger.exception("mis draft failed for company %s", body.company_id)
            raise HTTPException(
                status_code=502,
                detail={"code": "MIS_DRAFT_FAILED", "message": str(e)},
            ) from e

    @app.post(
        "/v1/copilot",
        response_model=CopilotResponse,
        response_model_by_alias=True,
        dependencies=[Depends(require_internal_token)],
    )
    async def copilot(body: CopilotRequest) -> CopilotResponse:
        try:
            return copilot_answer(body)
        except Exception as e:  # noqa: BLE001
            logger.exception("copilot failed for document %s", body.document_id)
            raise HTTPException(
                status_code=502,
                detail={"code": "COPILOT_FAILED", "message": str(e)},
            ) from e

    @app.on_event("startup")
    async def on_startup() -> None:
        logger.info(
            "FinBridge AI starting — model=%s, openai=%s, mock_fallback=%s",
            settings.OPENAI_VISION_MODEL,
            "configured" if get_openai_client() is not None else "MISSING",
            settings.USE_MOCK_AI_FALLBACK,
        )

    return app


app = create_app()
