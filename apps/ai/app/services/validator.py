"""Post-extraction validation: math checks, GSTIN format, anomaly detection."""

from __future__ import annotations

import re

from ..schemas import ExtractedInvoice, ExtractionAnomaly
from .currency import normalize_invoice_currency, validate_currency


GSTIN_PATTERN = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z]\d$")


def validate_invoice(invoice: ExtractedInvoice) -> list[ExtractionAnomaly]:
    invoice = normalize_invoice_currency(invoice)
    anomalies: list[ExtractionAnomaly] = []
    anomalies.extend(validate_currency(invoice))

    # Math validation
    sum_calc = (invoice.taxable_amount or 0) + (invoice.tax_amount or 0)
    total = invoice.total_amount or 0
    if total > 0 and abs(sum_calc - total) > 1.0:
        anomalies.append(
            ExtractionAnomaly(
                type="AMOUNT_MISMATCH",
                severity="MEDIUM",
                message=(
                    f"taxableAmount + taxAmount = {sum_calc:.2f}, but totalAmount = {total:.2f}. "
                    "Verify line items and tax."
                ),
                field="totalAmount",
            )
        )

    # GSTIN format
    if invoice.vendor_gstin and not GSTIN_PATTERN.match(invoice.vendor_gstin.strip()):
        anomalies.append(
            ExtractionAnomaly(
                type="GSTIN_INVALID",
                severity="LOW",
                message=f"Vendor GSTIN '{invoice.vendor_gstin}' does not match Indian GSTIN format.",
                field="vendorGstin",
            )
        )

    # Critical missing fields
    if not invoice.vendor:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD", severity="HIGH",
                message="Vendor name could not be extracted.", field="vendor",
            )
        )
    if not invoice.invoice_number:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD", severity="MEDIUM",
                message="Invoice number could not be extracted.", field="invoiceNumber",
            )
        )
    if total == 0:
        anomalies.append(
            ExtractionAnomaly(
                type="MISSING_FIELD", severity="HIGH",
                message="Total amount could not be extracted.", field="totalAmount",
            )
        )

    return anomalies
