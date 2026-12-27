from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class MISTransactionInput(BaseModel):
    """Single approved transaction passed to AI for analysis."""

    vendor: Optional[str] = None
    payment_head: Optional[str] = Field(default=None, alias="paymentHead")
    sub_head: Optional[str] = Field(default=None, alias="subHead")
    total_amount: float = Field(default=0.0, alias="totalAmount")
    tax_amount: float = Field(default=0.0, alias="taxAmount")
    invoice_date: Optional[str] = Field(default=None, alias="invoiceDate")
    currency: str = "INR"

    model_config = {"populate_by_name": True}


class MISDraftRequest(BaseModel):
    company_id: str = Field(alias="companyId")
    company_name: str = Field(alias="companyName")
    period: str  # YYYY-MM
    transactions: List[MISTransactionInput] = Field(default_factory=list)
    previous_period_summary: Optional[dict] = Field(
        default=None, alias="previousPeriodSummary"
    )

    model_config = {"populate_by_name": True}


class MISCategoryBreakdown(BaseModel):
    category: str
    amount: float
    percentage: float
    transaction_count: int = Field(alias="transactionCount")

    model_config = {"populate_by_name": True}


class MISTopVendor(BaseModel):
    vendor: str
    amount: float
    transaction_count: int = Field(alias="transactionCount")

    model_config = {"populate_by_name": True}


class MISSummary(BaseModel):
    total_expenses: float = Field(default=0.0, alias="totalExpenses")
    total_tax: float = Field(default=0.0, alias="totalTax")
    transaction_count: int = Field(default=0, alias="transactionCount")
    average_invoice: float = Field(default=0.0, alias="averageInvoice")
    unique_vendors: int = Field(default=0, alias="uniqueVendors")
    categories: List[MISCategoryBreakdown] = Field(default_factory=list)
    top_vendors: List[MISTopVendor] = Field(default_factory=list, alias="topVendors")
    mom_change_percent: Optional[float] = Field(default=None, alias="momChangePercent")

    model_config = {"populate_by_name": True}


class MISDraftResult(BaseModel):
    title: str
    period: str
    summary: MISSummary
    highlights: List[str] = Field(default_factory=list)
    narrative: str = ""
    model: str
    latency_ms: int = Field(default=0, alias="latencyMs")

    model_config = {"populate_by_name": True}
