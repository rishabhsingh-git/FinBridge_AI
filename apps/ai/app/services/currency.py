"""Currency normalization for extracted invoices — never guess INR for $ amounts."""

from __future__ import annotations

from ..schemas import ExtractedInvoice, ExtractionAnomaly

ISO_CURRENCIES = frozenset(
    {
        "INR",
        "USD",
        "EUR",
        "GBP",
        "AED",
        "SGD",
        "CAD",
        "AUD",
        "JPY",
        "CHF",
        "CNY",
        "HKD",
        "NZD",
        "UNKNOWN",
    }
)

ALIASES: dict[str, str] = {
    "RS": "INR",
    "RUPEE": "INR",
    "RUPEES": "INR",
    "₹": "INR",
    "DOLLAR": "USD",
    "DOLLARS": "USD",
    "US DOLLAR": "USD",
    "US$": "USD",
    "$": "USD",
    "€": "EUR",
    "EURO": "EUR",
    "EUROS": "EUR",
    "£": "GBP",
    "POUND": "GBP",
    "POUNDS": "GBP",
}

# SaaS / international vendors often bill in USD — flag suspicious INR assignment
INTERNATIONAL_VENDOR_HINTS = (
    "amazon",
    "aws",
    "google",
    "microsoft",
    "azure",
    "stripe",
    "openai",
    "eleven",
    "github",
    "adobe",
    "salesforce",
    "notion",
    "slack",
    "zoom",
    "dropbox",
    "atlassian",
    "hubspot",
    "twilio",
    "sendgrid",
    "cloudflare",
    "digitalocean",
    "vercel",
    "figma",
)


def normalize_invoice_currency(invoice: ExtractedInvoice) -> ExtractedInvoice:
    raw = (invoice.currency or "").strip()
    upper = raw.upper()
    if upper in ALIASES:
        upper = ALIASES[upper]
    elif upper not in ISO_CURRENCIES:
        # e.g. model returned "US Dollar" or empty
        compact = upper.replace(" ", "")
        upper = ALIASES.get(compact, "UNKNOWN")
    invoice.currency = upper
    return invoice


def validate_currency(invoice: ExtractedInvoice) -> list[ExtractionAnomaly]:
    anomalies: list[ExtractionAnomaly] = []
    c = (invoice.currency or "UNKNOWN").upper()

    if c == "UNKNOWN":
        anomalies.append(
            ExtractionAnomaly(
                type="LOW_CONFIDENCE",
                severity="HIGH",
                message=(
                    "Currency could not be read from the document. "
                    "Do not assume INR — verify the symbol on the invoice."
                ),
                field="currency",
            )
        )
        return anomalies

    vendor_l = (invoice.vendor or "").lower()
    if c == "INR" and any(h in vendor_l for h in INTERNATIONAL_VENDOR_HINTS):
        anomalies.append(
            ExtractionAnomaly(
                type="CURRENCY_UNCERTAIN",
                severity="MEDIUM",
                message=(
                    f"Vendor '{invoice.vendor}' often invoices in USD/EUR. "
                    "Currency was extracted as INR — please verify against the document "
                    "(e.g. $20 must stay USD, not ₹20)."
                ),
                field="currency",
            )
        )

    return anomalies
