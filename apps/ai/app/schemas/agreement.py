from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class AgreementExtractionRequest(BaseModel):
    agreement_id: str = Field(alias="agreementId")
    storage_key: str = Field(alias="storageKey")
    mime_type: str = Field(alias="mimeType")
    file_name: str = Field(alias="fileName")

    model_config = {"populate_by_name": True}


class AgreementField(BaseModel):
    value: str | None = None
    confidence: float = 0.0


class AgreementSelectedPlan(BaseModel):
    value: Literal["STARTER", "GROWTH", "ENTERPRISE"] | None = None
    confidence: float = 0.0


class AgreementExtractionResult(BaseModel):
    firm_name: AgreementField = Field(default_factory=AgreementField, alias="firmName")
    business_address: AgreementField = Field(
        default_factory=AgreementField, alias="businessAddress"
    )
    gst_number: AgreementField = Field(default_factory=AgreementField, alias="gstNumber")
    selected_plan: AgreementSelectedPlan = Field(
        default_factory=AgreementSelectedPlan, alias="selectedPlan"
    )
    primary_admin_name: AgreementField = Field(
        default_factory=AgreementField, alias="primaryAdminName"
    )
    primary_admin_email: AgreementField = Field(
        default_factory=AgreementField, alias="primaryAdminEmail"
    )
    signature_present: bool = Field(default=False, alias="signaturePresent")
    signature_confidence: float = Field(default=0.0, alias="signatureConfidence")
    overall_confidence: float = Field(default=0.0, alias="overallConfidence")
    reasoning: str = ""
    model: str
    latency_ms: int = Field(default=0, alias="latencyMs")

    model_config = {"populate_by_name": True}
