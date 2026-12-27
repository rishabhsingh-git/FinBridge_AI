'use client';

import type { DocumentDto, TransactionDto } from '@fin-bridge/types';
import { ConfidencePill } from './confidence-pill';
import { formatCurrency, formatDate } from '@/lib/utils';

type ExtractedInvoice = {
  vendor?: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  currency?: string;
  taxableAmount?: number;
  taxAmount?: number;
  totalAmount?: number;
};

function readInvoice(doc: DocumentDto | null | undefined): ExtractedInvoice | null {
  if (!doc?.extractedData) return null;
  return doc.extractedData as ExtractedInvoice;
}

function fieldConfidence(
  doc: DocumentDto | null | undefined,
  key: string,
): number | undefined {
  const fc = (doc?.aiMeta as { fieldConfidence?: Record<string, number> } | null)
    ?.fieldConfidence;
  return fc?.[key];
}

export function ExtractionPreview({
  document,
  transaction,
}: {
  document: DocumentDto | null | undefined;
  transaction?: TransactionDto | null;
}) {
  const inv = readInvoice(document);
  if (!inv && !transaction) return null;

  const currency = transaction?.currency ?? inv?.currency ?? 'UNKNOWN';
  const displayCurrency = currency === 'UNKNOWN' ? 'INR' : currency;

  const rows: Array<{
    label: string;
    value: string;
    confidence?: number;
    highlight?: boolean;
  }> = [
    {
      label: 'Vendor',
      value: transaction?.vendor ?? inv?.vendor ?? '—',
      confidence: fieldConfidence(document, 'vendor'),
    },
    {
      label: 'Invoice #',
      value: transaction?.invoiceNumber ?? inv?.invoiceNumber ?? '—',
      confidence: fieldConfidence(document, 'invoiceNumber'),
    },
    {
      label: 'Invoice date',
      value:
        transaction?.invoiceDate ?? inv?.invoiceDate
          ? formatDate(transaction?.invoiceDate ?? inv!.invoiceDate!)
          : '—',
      confidence: fieldConfidence(document, 'invoiceDate'),
    },
    {
      label: 'Currency',
      value: currency,
      confidence: fieldConfidence(document, 'currency'),
      highlight: true,
    },
    {
      label: 'Total',
      value: formatCurrency(
        Number(transaction?.totalAmount ?? inv?.totalAmount ?? 0),
        displayCurrency,
      ),
      confidence: fieldConfidence(document, 'totalAmount'),
      highlight: true,
    },
    {
      label: 'Tax',
      value: formatCurrency(
        Number(transaction?.taxAmount ?? inv?.taxAmount ?? 0),
        displayCurrency,
      ),
      confidence: fieldConfidence(document, 'taxAmount'),
    },
  ];

  return (
    <div className="overflow-hidden rounded-lg border border-border/60">
      <div className="border-b border-border/60 bg-muted/30 px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          AI extraction preview
        </p>
        <p className="text-[11px] text-muted-foreground">
          Amounts shown in document currency — not converted.
        </p>
      </div>
      <table className="w-full text-sm">
        <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Field</th>
            <th className="px-3 py-2 text-left font-medium">Extracted</th>
            <th className="px-3 py-2 text-right font-medium">AI</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((r) => (
            <tr
              key={r.label}
              className={r.highlight ? 'bg-primary/5' : undefined}
            >
              <td className="px-3 py-2 text-muted-foreground">{r.label}</td>
              <td className="px-3 py-2 font-medium">{r.value}</td>
              <td className="px-3 py-2 text-right">
                {r.confidence != null ? (
                  <ConfidencePill confidence={r.confidence} />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
