from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ExtractionLineItem(BaseModel):
    description: str
    quantity: float | None = None
    unit_price: float | None = Field(default=None, alias="unitPrice")
    amount: float
    hsn: str | None = None
    tax_rate: float | None = Field(default=None, alias="taxRate")
    confidence: float = 0.85

    model_config = {"populate_by_name": True}


class ExtractedInvoice(BaseModel):
    vendor: str | None = None
    vendor_gstin: str | None = Field(default=None, alias="vendorGstin")
    vendor_address: str | None = Field(default=None, alias="vendorAddress")
    invoice_number: str | None = Field(default=None, alias="invoiceNumber")
    invoice_date: str | None = Field(default=None, alias="invoiceDate")
    due_date: str | None = Field(default=None, alias="dueDate")
    buyer: str | None = None
    buyer_gstin: str | None = Field(default=None, alias="buyerGstin")
    currency: str = "UNKNOWN"
    taxable_amount: float = Field(default=0.0, alias="taxableAmount")
    tax_amount: float = Field(default=0.0, alias="taxAmount")
    total_amount: float = Field(default=0.0, alias="totalAmount")
    line_items: list[ExtractionLineItem] = Field(default_factory=list, alias="lineItems")

    model_config = {"populate_by_name": True}


class ExtractionAnomaly(BaseModel):
    type: Literal[
        "AMOUNT_MISMATCH",
        "MISSING_FIELD",
        "LOW_CONFIDENCE",
        "DUPLICATE_SUSPECT",
        "GSTIN_INVALID",
        "AMOUNT_DEVIATION",
        "TAX_MISMATCH",
        "CURRENCY_UNCERTAIN",
    ]
    severity: Literal["LOW", "MEDIUM", "HIGH"]
    message: str
    field: str | None = None


class AICategorySuggestion(BaseModel):
    payment_head_code: str = Field(alias="paymentHeadCode")
    payment_head_name: str = Field(alias="paymentHeadName")
    sub_head_code: str | None = Field(default=None, alias="subHeadCode")
    sub_head_name: str | None = Field(default=None, alias="subHeadName")
    reason: str
    confidence: float = 0.7

    model_config = {"populate_by_name": True}


class SubHeadHint(BaseModel):
    code: str
    name: str
    keywords: list[str] = Field(default_factory=list)
    vendor_patterns: list[str] = Field(default_factory=list, alias="vendorPatterns")


class PaymentHeadHint(BaseModel):
    code: str
    name: str
    keywords: list[str] = Field(default_factory=list)
    vendor_patterns: list[str] = Field(default_factory=list, alias="vendorPatterns")
    sub_heads: list[SubHeadHint] = Field(default_factory=list, alias="subHeads")

    model_config = {"populate_by_name": True}


class ExtractionRequest(BaseModel):
    document_id: str = Field(alias="documentId")
    tenant_id: str = Field(alias="tenantId")
    company_id: str = Field(alias="companyId")
    storage_key: str = Field(alias="storageKey")
    mime_type: str = Field(alias="mimeType")
    file_name: str = Field(alias="fileName")
    payment_heads: list[PaymentHeadHint] = Field(default_factory=list, alias="paymentHeads")

    model_config = {"populate_by_name": True}


class ExtractionResult(BaseModel):
    document_id: str = Field(alias="documentId")
    invoice: ExtractedInvoice
    document_kind: str = Field(default="TAX_INVOICE", alias="documentKind")
    document_kind_confidence: float = Field(default=0.85, alias="documentKindConfidence")
    field_confidence: dict[str, float] = Field(default_factory=dict, alias="fieldConfidence")
    overall_confidence: float = Field(alias="overallConfidence")
    anomalies: list[ExtractionAnomaly] = Field(default_factory=list)
    category_suggestions: list[AICategorySuggestion] = Field(
        default_factory=list, alias="categorySuggestions"
    )
    reasoning: str = ""
    model: str
    latency_ms: int = Field(alias="latencyMs")
    tokens_used: int | None = Field(default=None, alias="tokensUsed")

    model_config = {"populate_by_name": True}
