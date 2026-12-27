"""Validation rules that depend on detected document type."""

from __future__ import annotations

import re

from ..schemas import ExtractedInvoice, ExtractionAnomaly
from .currency import normalize_invoice_currency, validate_currency
from .document_classifier import DocumentKind

GSTIN_PATTERN = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z]\d$")

INVOICE_ONLY_ANOMALY_FIELDS = frozenset({"vendorGstin", "invoiceNumber"})
INVOICE_ONLY_ANOMALY_TYPES = frozenset({"GSTIN_INVALID"})


def filter_anomalies_for_kind(
    anomalies: list[ExtractionAnomaly],
    kind: DocumentKind,
) -> list[ExtractionAnomaly]:
    if kind == "TAX_INVOICE":
        return anomalies
    filtered: list[ExtractionAnomaly] = []
    for a in anomalies:
        if a.type in INVOICE_ONLY_ANOMALY_TYPES:
            continue
        if a.field in INVOICE_ONLY_ANOMALY_FIELDS:
            continue
        if kind == "PAYSLIP" and a.field in INVOICE_ONLY_ANOMALY_FIELDS:
            continue
        filtered.append(a)
    return filtered


def validate_tax_invoice(invoice: ExtractedInvoice) -> list[ExtractionAnomaly]:
    from .validator import validate_invoice

    return validate_invoice(invoice)


def validate_payslip(invoice: ExtractedInvoice) -> list[ExtractionAnomaly]:
    invoice = normalize_invoice_currency(invoice)
    anomalies: list[ExtractionAnomaly] = []
    if not invoice.vendor:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD",
                severity="HIGH",
                message="Employer / company name could not be extracted.",
                field="vendor",
            )
        )
    if (invoice.total_amount or 0) <= 0:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD",
                severity="HIGH",
                message="Net pay / total amount could not be extracted.",
                field="totalAmount",
            )
        )
    if not invoice.invoice_date:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD",
                severity="MEDIUM",
                message="Salary period or pay date could not be extracted.",
                field="invoiceDate",
            )
        )
    return anomalies


def validate_for_kind(kind: DocumentKind, invoice: ExtractedInvoice) -> list[ExtractionAnomaly]:
    if kind == "PAYSLIP":
        return validate_payslip(invoice)
    if kind in ("BANK_STATEMENT", "CONTRACT", "LEDGER", "UNKNOWN"):
        return validate_currency(normalize_invoice_currency(invoice))
    if kind in ("RECEIPT", "UTILITY_BILL"):
        base = validate_tax_invoice(invoice)
        return filter_anomalies_for_kind(base, kind)
    return validate_tax_invoice(invoice)
