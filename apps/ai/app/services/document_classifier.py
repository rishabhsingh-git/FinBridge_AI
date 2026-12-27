"""Heuristic document-type classification from filename and AI reasoning."""

from __future__ import annotations

import re
from typing import Literal

DocumentKind = Literal[
    "TAX_INVOICE",
    "PAYSLIP",
    "BANK_STATEMENT",
    "RECEIPT",
    "UTILITY_BILL",
    "CONTRACT",
    "LEDGER",
    "UNKNOWN",
]

_PATTERNS: list[tuple[DocumentKind, re.Pattern[str]]] = [
    ("PAYSLIP", re.compile(r"payslip|pay\s*slip|salary\s*slip|payroll", re.I)),
    ("BANK_STATEMENT", re.compile(r"bank\s*statement|account\s*statement|stmt", re.I)),
    ("RECEIPT", re.compile(r"receipt|pos\s*slip", re.I)),
    ("UTILITY_BILL", re.compile(r"utility|electricity|electric|water\s*bill|internet\s*bill|gas\s*bill", re.I)),
    ("CONTRACT", re.compile(r"contract|agreement|mou|nda", re.I)),
    ("LEDGER", re.compile(r"ledger|journal|trial\s*balance", re.I)),
    ("TAX_INVOICE", re.compile(r"tax\s*invoice|invoice|gst\s*invoice|bill\s*of\s*supply", re.I)),
]


def classify_document(
    file_name: str,
    reasoning: str | None = None,
    uploaded_type: str | None = None,
) -> tuple[DocumentKind, float]:
    text = f"{file_name} {(reasoning or '')}".lower()
    best: DocumentKind = "UNKNOWN"
    score = 0.55

    for kind, pattern in _PATTERNS:
        if pattern.search(text):
            best = kind
            score = 0.92 if pattern.search(file_name) else 0.84
            break

    if best == "UNKNOWN" and uploaded_type:
        mapping: dict[str, DocumentKind] = {
            "INVOICE": "TAX_INVOICE",
            "BANK_STATEMENT": "BANK_STATEMENT",
            "SALARY_REGISTER": "PAYSLIP",
            "RECEIPT": "RECEIPT",
            "MIS_REPORT": "LEDGER",
        }
        best = mapping.get(uploaded_type.upper(), "UNKNOWN")
        score = 0.7 if best != "UNKNOWN" else 0.5

    if best == "UNKNOWN":
        best = "TAX_INVOICE"
        score = 0.6

    return best, score


def validation_profile_label(kind: DocumentKind) -> str:
    labels = {
        "TAX_INVOICE": "Tax invoice (GST)",
        "PAYSLIP": "Payroll document",
        "BANK_STATEMENT": "Bank reconciliation",
        "RECEIPT": "Expense receipt",
        "UTILITY_BILL": "Utility bill",
        "CONTRACT": "Contract / agreement",
        "LEDGER": "Accounting ledger",
        "UNKNOWN": "General financial document",
    }
    return labels.get(kind, labels["UNKNOWN"])


def workflow_route_label(kind: DocumentKind) -> str:
    routes = {
        "TAX_INVOICE": "Transaction review → GST reconciliation",
        "PAYSLIP": "Payroll workflow → salary register",
        "BANK_STATEMENT": "Bank reconciliation workflow",
        "RECEIPT": "Petty cash / expense review",
        "UTILITY_BILL": "Operating expense review",
        "CONTRACT": "Agreement archive (no GST posting)",
        "LEDGER": "Ledger import review",
        "UNKNOWN": "Manual review queue",
    }
    return routes.get(kind, routes["UNKNOWN"])
