import type { DetectedDocumentKind, FieldAiInsight } from '@fin-bridge/types';
import { filterAnomaliesForKind } from './document-intelligence';

const FIELD_LABELS: Record<string, string> = {
  vendor: 'Vendor',
  vendorGstin: 'GSTIN',
  invoiceNumber: 'Invoice number',
  invoiceDate: 'Invoice date',
  totalAmount: 'Total amount',
  taxAmount: 'Tax amount',
  currency: 'Currency',
};

const SKIP_FIELDS_BY_KIND: Partial<Record<DetectedDocumentKind, Set<string>>> = {
  PAYSLIP: new Set(['vendorGstin', 'invoiceNumber']),
  BANK_STATEMENT: new Set(['vendorGstin', 'invoiceNumber', 'taxAmount']),
  CONTRACT: new Set(['vendorGstin', 'taxAmount', 'taxableAmount']),
};

export function buildFieldExplanations(
  fieldConfidence: Record<string, number>,
  anomalies: Array<{ type: string; field?: string | null; message: string }>,
  invoice: { vendor?: string | null; currency?: string },
  detectedKind: DetectedDocumentKind = 'TAX_INVOICE',
): FieldAiInsight[] {
  const insights: FieldAiInsight[] = [];
  const filteredAnomalies = filterAnomaliesForKind(anomalies, detectedKind);
  const skipFields = SKIP_FIELDS_BY_KIND[detectedKind] ?? new Set();

  for (const [field, conf] of Object.entries(fieldConfidence)) {
    if (skipFields.has(field)) continue;
    if (conf >= 0.85) continue;
    const anomaly = filteredAnomalies.find((a) => a.field === field);
    const severity: FieldAiInsight['severity'] =
      conf < 0.6 ? 'high' : conf < 0.75 ? 'medium' : 'low';

    let why = anomaly?.message ?? `OCR confidence is ${Math.round(conf * 100)}% for this field.`;
    let suggestedAction = 'Verify against the original document before approval.';

    if (field === 'currency') {
      why =
        anomaly?.message ??
        'Currency symbol or code was ambiguous on the scan.';
      suggestedAction =
        'Confirm whether the invoice is USD, INR, or another currency — do not assume INR.';
    }
    if (field === 'vendor' && invoice.vendor) {
      why = `Vendor text "${invoice.vendor}" may be partially misread.`;
      suggestedAction = 'Match vendor to your chart of accounts or prior invoices.';
    }
    if (field === 'vendorGstin') {
      why = anomaly?.message ?? 'GSTIN format or legibility is uncertain.';
      suggestedAction = 'Request a clearer scan or validate on the GST portal.';
    }

    insights.push({
      field,
      label: FIELD_LABELS[field] ?? field,
      confidence: conf,
      severity,
      why,
      suggestedAction,
    });
  }

  for (const a of filteredAnomalies) {
    if (a.field && insights.some((i) => i.field === a.field)) continue;
    if (a.type === 'CURRENCY_UNCERTAIN') {
      insights.push({
        field: 'currency',
        label: 'Currency',
        confidence: fieldConfidence.currency ?? 0.5,
        severity: 'high',
        why: a.message,
        suggestedAction: 'Verify currency on the printed invoice total line.',
        suggestedValue: invoice.currency ?? null,
      });
    }
  }

  return insights;
}
