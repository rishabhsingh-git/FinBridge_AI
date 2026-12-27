"""Deterministic mock extractor used as a graceful fallback when OPENAI_API_KEY
is missing or the OpenAI call fails. Lets the demo keep working without API access.
"""

from __future__ import annotations

import hashlib
import random
import time
from typing import Iterable

from ..schemas import (
    AICategorySuggestion,
    ExtractedInvoice,
    ExtractionAnomaly,
    ExtractionLineItem,
    ExtractionResult,
    PaymentHeadHint,
)


VENDORS = [
    ("Amazon Web Services India", "OPEX", "OPEX-SAAS"),
    ("Slack Technologies LLC", "OPEX", "OPEX-SAAS"),
    ("Notion Labs Inc", "OPEX", "OPEX-SAAS"),
    ("Indiranagar Properties LLP", "OPEX", "OPEX-RENT"),
    ("Bengaluru Power Co.", "OPEX", "OPEX-UTIL"),
    ("Uber India Systems", "OPEX", "OPEX-TRAVEL"),
    ("ZoomInfo Technologies", "SALES", "SAL-ADS"),
    ("Stripe Payments India", "OPEX", "OPEX-SAAS"),
]


def build_mock_extraction(
    document_id: str,
    file_name: str,
    heads: Iterable[PaymentHeadHint],
) -> ExtractionResult:
    seed = int(hashlib.md5(document_id.encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    vendor, head_code, sub_code = rng.choice(VENDORS)

    taxable = round(rng.uniform(8000, 250000), 2)
    tax = round(taxable * 0.18, 2)
    total = round(taxable + tax, 2)

    heads_list = list(heads)
    head_lookup = {h.code: h for h in heads_list}
    sub_lookup = {s.code: (h, s) for h in heads_list for s in (h.sub_heads or [])}

    matched_head = head_lookup.get(head_code)
    matched_sub_pair = sub_lookup.get(sub_code)

    suggestions = []
    if matched_sub_pair:
        h, s = matched_sub_pair
        suggestions.append(
            AICategorySuggestion(
                paymentHeadCode=h.code,
                paymentHeadName=h.name,
                subHeadCode=s.code,
                subHeadName=s.name,
                reason=f"Vendor '{vendor}' looks like a {s.name.lower()} expense.",
                confidence=0.91,
            )
        )
    elif matched_head:
        suggestions.append(
            AICategorySuggestion(
                paymentHeadCode=matched_head.code,
                paymentHeadName=matched_head.name,
                reason=f"Vendor '{vendor}' fits under {matched_head.name}.",
                confidence=0.82,
            )
        )

    invoice = ExtractedInvoice(
        vendor=vendor,
        vendorGstin=f"29ABCDE1234F1Z{rng.randint(1, 9)}",
        vendorAddress=None,
        invoiceNumber=f"INV-{rng.randint(20240000, 20269999)}",
        invoiceDate="2026-05-01",
        dueDate="2026-05-15",
        buyer="Demo Co Pvt Ltd",
        buyerGstin=None,
        currency="INR",
        taxableAmount=taxable,
        taxAmount=tax,
        totalAmount=total,
        lineItems=[
            ExtractionLineItem(
                description="Service subscription",
                quantity=1,
                unitPrice=taxable,
                amount=taxable,
                taxRate=18,
                confidence=0.9,
            ),
        ],
    )

    anomalies: list[ExtractionAnomaly] = []
    if rng.random() < 0.2:
        anomalies.append(
            ExtractionAnomaly(
                type="AMOUNT_DEVIATION",
                severity="LOW",
                message="Amount slightly higher than typical for this vendor.",
                field="totalAmount",
            )
        )

    return ExtractionResult(
        documentId=document_id,
        invoice=invoice,
        fieldConfidence={
            "vendor": 0.94,
            "vendorGstin": 0.78,
            "invoiceNumber": 0.92,
            "invoiceDate": 0.88,
            "totalAmount": 0.96,
            "taxAmount": 0.93,
        },
        overallConfidence=round(rng.uniform(0.82, 0.97), 3),
        anomalies=anomalies,
        categorySuggestions=suggestions,
        reasoning=f"Vendor name '{vendor}' and the line items suggest a recurring operating expense.",
        model="mock-fallback",
        latencyMs=int((time.time() % 1) * 1200 + 600),
    )
