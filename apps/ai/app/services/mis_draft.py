"""MIS draft generator — deterministic aggregation + LLM narrative."""

from __future__ import annotations

import json
import logging
import time
from collections import defaultdict
from typing import List

from ..config import get_settings
from ..schemas import (
    MISCategoryBreakdown,
    MISDraftRequest,
    MISDraftResult,
    MISSummary,
    MISTopVendor,
    MISTransactionInput,
)
from .openai_client import get_openai_client

logger = logging.getLogger("finbridge.ai.mis")


def _aggregate(transactions: List[MISTransactionInput]) -> MISSummary:
    total_expenses = sum(t.total_amount for t in transactions)
    total_tax = sum(t.tax_amount for t in transactions)
    count = len(transactions)
    avg = total_expenses / count if count else 0.0

    by_cat: dict[str, dict] = defaultdict(lambda: {"amount": 0.0, "count": 0})
    by_vendor: dict[str, dict] = defaultdict(lambda: {"amount": 0.0, "count": 0})
    for t in transactions:
        cat = t.payment_head or "Uncategorized"
        by_cat[cat]["amount"] += t.total_amount
        by_cat[cat]["count"] += 1
        if t.vendor:
            by_vendor[t.vendor]["amount"] += t.total_amount
            by_vendor[t.vendor]["count"] += 1

    categories = [
        MISCategoryBreakdown(
            category=k,
            amount=round(v["amount"], 2),
            percentage=round((v["amount"] / total_expenses * 100) if total_expenses else 0.0, 2),
            transactionCount=v["count"],
        )
        for k, v in sorted(by_cat.items(), key=lambda x: -x[1]["amount"])
    ]
    top_vendors = [
        MISTopVendor(
            vendor=k,
            amount=round(v["amount"], 2),
            transactionCount=v["count"],
        )
        for k, v in sorted(by_vendor.items(), key=lambda x: -x[1]["amount"])[:5]
    ]
    return MISSummary(
        totalExpenses=round(total_expenses, 2),
        totalTax=round(total_tax, 2),
        transactionCount=count,
        averageInvoice=round(avg, 2),
        uniqueVendors=len(by_vendor),
        categories=categories,
        topVendors=top_vendors,
    )


def _fallback_narrative(summary: MISSummary, period: str, company_name: str) -> tuple[str, List[str]]:
    bullets: List[str] = []
    if summary.transaction_count == 0:
        return (
            f"No approved transactions for {company_name} in {period}.",
            ["No data available for this period."],
        )
    bullets.append(
        f"Processed {summary.transaction_count} invoices totaling ₹{summary.total_expenses:,.0f}"
    )
    if summary.categories:
        top = summary.categories[0]
        bullets.append(
            f"Top expense category: {top.category} (₹{top.amount:,.0f}, {top.percentage:.1f}% of spend)"
        )
    if summary.top_vendors:
        v = summary.top_vendors[0]
        bullets.append(
            f"Largest vendor: {v.vendor} (₹{v.amount:,.0f} across {v.transaction_count} invoices)"
        )
    bullets.append(f"Average invoice value: ₹{summary.average_invoice:,.0f}")
    bullets.append(f"Total GST/tax component: ₹{summary.total_tax:,.0f}")
    if summary.unique_vendors:
        bullets.append(f"Vendor concentration: {summary.unique_vendors} unique vendors served")
    narrative = (
        f"{company_name} processed {summary.transaction_count} approved invoices in {period}, "
        f"totaling ₹{summary.total_expenses:,.0f} in expenses with ₹{summary.total_tax:,.0f} in GST. "
        f"The largest spend category was {summary.categories[0].category if summary.categories else 'N/A'}."
    )
    return narrative, bullets


def _llm_narrative(
    summary: MISSummary,
    period: str,
    company_name: str,
    prev: dict | None,
) -> tuple[str, List[str], str]:
    """Try LLM, fall back to deterministic narrative."""
    settings = get_settings()
    client = get_openai_client()
    if client is None:
        narrative, bullets = _fallback_narrative(summary, period, company_name)
        return narrative, bullets, "fallback-deterministic"

    try:
        payload = {
            "company": company_name,
            "period": period,
            "totals": {
                "expenses": summary.total_expenses,
                "tax": summary.total_tax,
                "transactions": summary.transaction_count,
                "averageInvoice": summary.average_invoice,
            },
            "categories": [c.model_dump() for c in summary.categories[:8]],
            "topVendors": [v.model_dump() for v in summary.top_vendors],
            "previousPeriod": prev,
        }
        system = (
            "You are an MIS analyst for an accounting firm. Generate a concise executive "
            "summary (2-3 sentences) and 5 sharp insight bullets from approved transaction "
            "data. Focus on: spend trends, vendor concentration, category dominance, GST "
            "observations. Be specific with numbers. Return JSON: "
            '{"narrative": "...", "highlights": ["...", ...]}'
        )
        user = f"Generate MIS insights for this period:\n\n{json.dumps(payload, indent=2)}"
        resp = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            response_format={"type": "json_object"},
            temperature=0.4,
        )
        content = resp.choices[0].message.content or "{}"
        parsed = json.loads(content)
        narrative = parsed.get("narrative", "")
        highlights = parsed.get("highlights", []) or []
        if not narrative or not highlights:
            fn, fb = _fallback_narrative(summary, period, company_name)
            return fn, fb, "fallback-empty-llm"
        return narrative, [str(h) for h in highlights][:8], settings.OPENAI_MODEL
    except Exception as e:  # noqa: BLE001
        logger.warning("LLM narrative failed, using fallback: %s", e)
        narrative, bullets = _fallback_narrative(summary, period, company_name)
        return narrative, bullets, "fallback-error"


def run_mis_draft(req: MISDraftRequest) -> MISDraftResult:
    started = time.time()
    summary = _aggregate(req.transactions)
    narrative, highlights, model = _llm_narrative(
        summary, req.period, req.company_name, req.previous_period_summary
    )
    title = f"MIS Report — {req.company_name} — {req.period}"
    return MISDraftResult(
        title=title,
        period=req.period,
        summary=summary,
        highlights=highlights,
        narrative=narrative,
        model=model,
        latencyMs=int((time.time() - started) * 1000),
    )
