'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, CircleAlert, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import type { DocumentDto, TransactionDto } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/lib/utils';

interface ExtractionHeroProps {
  document: DocumentDto;
  transaction: TransactionDto;
}

interface FieldRow {
  label: string;
  value: string;
  confidence?: number;
  inlineBadge?: { text: string; tone: 'destructive' | 'warning' | 'success' };
  statusBadge?: { text: string; tone: 'destructive' | 'warning' };
}

function isValidGstin(g: string | null | undefined): boolean {
  if (!g) return false;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/i.test(g);
}

function fieldConfidence(doc: DocumentDto, key: string): number | undefined {
  const fc = (doc.aiMeta as { fieldConfidence?: Record<string, number> } | null)
    ?.fieldConfidence;
  return fc?.[key];
}

function categoryFromAi(doc: DocumentDto): { name?: string; confidence?: number } | null {
  const meta = doc.aiMeta as
    | {
        categorySuggestions?: Array<{
          paymentHeadName?: string;
          confidence?: number;
        }>;
      }
    | null;
  const first = meta?.categorySuggestions?.[0];
  if (!first) return null;
  return { name: first.paymentHeadName, confidence: first.confidence };
}

export function ExtractionHero({ document, transaction }: ExtractionHeroProps) {
  const overall = document.confidenceScore ?? 0;
  const overallPct = Math.round(overall * 100);
  const cat = categoryFromAi(document);

  const documentKind = (document.aiMeta as { documentKind?: string } | null)?.documentKind;
  const documentKindConfidence = (document.aiMeta as { documentKindConfidence?: number } | null)?.documentKindConfidence ?? 0;

  const documentTypeLabel = {
    TAX_INVOICE: 'Tax Invoice',
    RECEIPT: 'Receipt',
    BANK_STATEMENT: 'Bank Statement',
    SALARY_REGISTER: 'Salary Register',
    LEDGER: 'Ledger',
    OTHER: 'Unsupported Document',
  }[documentKind as string] ?? documentKind ?? 'Unknown';

  const fields = useMemo<FieldRow[]>(() => {
    const gstinValid = isValidGstin(transaction.vendorGstin);
    return [
      {
        label: 'Vendor Name',
        value: transaction.vendor ?? '—',
        confidence: fieldConfidence(document, 'vendor'),
      },
      {
        label: 'Vendor GSTIN',
        value: transaction.vendorGstin ?? '—',
        confidence: fieldConfidence(document, 'vendorGstin'),
        inlineBadge: transaction.vendorGstin
          ? gstinValid
            ? { text: 'valid', tone: 'success' }
            : { text: 'invalid', tone: 'destructive' }
          : undefined,
        statusBadge:
          transaction.vendorGstin && !gstinValid
            ? { text: 'Needs Review', tone: 'destructive' }
            : undefined,
      },
      {
        label: 'Invoice Number',
        value: transaction.invoiceNumber ?? '—',
        confidence: fieldConfidence(document, 'invoiceNumber'),
      },
      {
        label: 'Invoice Date',
        value: transaction.invoiceDate ? formatDate(transaction.invoiceDate) : '—',
        confidence: fieldConfidence(document, 'invoiceDate'),
      },
      {
        label: 'Due Date',
        value: transaction.dueDate ? formatDate(transaction.dueDate) : '—',
      },
      {
        label: 'Currency',
        value: transaction.currency ?? 'INR',
        confidence: 1,
      },
      {
        label: 'Taxable Amount',
        value: transaction.taxableAmount
          ? formatCurrency(Number(transaction.taxableAmount), transaction.currency || 'INR')
          : '—',
        confidence: fieldConfidence(document, 'taxableAmount'),
      },
      {
        label: 'Tax Amount',
        value: transaction.taxAmount
          ? formatCurrency(Number(transaction.taxAmount), transaction.currency || 'INR')
          : '—',
        confidence: fieldConfidence(document, 'taxAmount'),
      },
      {
        label: 'Total Amount',
        value: transaction.totalAmount
          ? formatCurrency(Number(transaction.totalAmount), transaction.currency || 'INR')
          : '—',
        confidence: fieldConfidence(document, 'totalAmount'),
      },
      {
        label: 'Line Items',
        value: `${transaction.lineItems.length} items`,
        confidence: transaction.lineItems.length > 0 ? 0.95 : undefined,
      },
      {
        label: 'Payment Head',
        value: cat?.name ?? '—',
        confidence: cat?.confidence,
        statusBadge:
          cat && (cat.confidence ?? 0) < 0.7
            ? { text: 'Review', tone: 'warning' }
            : undefined,
      },
    ];
  }, [document, transaction, cat]);

  const fieldsTotal = fields.length;
  const fieldsExtracted = fields.filter(
    (f) => f.value !== '—' && f.value !== '0 items',
  ).length;
  const needsReview = fields.filter((f) => f.statusBadge).length;

  const anomalies = (document.anomalies ?? []) as Array<{
    type: string;
    severity: string;
    message: string;
    field?: string | null;
  }>;

  const aiReasoning =
    anomalies.find((a) => a.severity === 'HIGH')?.message ||
    (document.aiMeta as { reasoning?: string } | null)?.reasoning ||
    'All fields extracted successfully.';

  const model =
    (document.aiMeta as { model?: string } | null)?.model ?? 'GPT-4o';

  const half = Math.ceil(fields.length / 2);
  const leftCol = fields.slice(0, half);
  const rightCol = fields.slice(half);

  // Show warning for unsupported documents
  const isUnsupported = documentKind === 'OTHER' && documentKindConfidence < 0.6;

  return (
    <div className="flex h-full flex-col">
      {isUnsupported && (
        <div className="border-b border-destructive/40 bg-destructive/5 px-4 py-3">
          <p className="text-sm font-semibold text-destructive">⚠️ Unsupported Document Type</p>
          <p className="mt-1 text-xs text-destructive/80">
            This document type may not extract correctly. Please review manually or upload a different document type (Invoice, Receipt, Bank Statement, or Salary Register).
          </p>
        </div>
      )}
      {/* Top stats banner */}
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-2 items-center gap-3 border-b border-border/60 px-4 py-3 md:grid-cols-5"
      >
        <Stat label="Document Type" value={documentTypeLabel} tone={documentKind === 'OTHER' ? 'warning' : 'success'} />
        <Stat label="Confidence Score" value={`${overallPct}%`} tone="success" />
        <Stat label="Fields Extracted" value={`${fieldsExtracted}/${fieldsTotal}`} />
        <Stat
          label="Needs Review"
          value={String(needsReview)}
          tone={needsReview > 0 ? 'warning' : 'default'}
        />
        <div className="md:text-right">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Extraction Model
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold md:justify-end">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{model}</span>
          </p>
        </div>
      </motion.div>

      {/* Single column by default; split into 2 columns only on very wide screens */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="grid grid-cols-1 divide-x-0 divide-y divide-border/60 2xl:grid-cols-2 2xl:divide-x 2xl:divide-y-0">
          <FieldTable rows={leftCol} />
          <FieldTable rows={rightCol} />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-border/60 p-4 sm:grid-cols-3">
          <InsightCard
            title="AI Reasoning & Insights"
            tone="default"
            icon={<Sparkles className="h-3.5 w-3.5" />}
          >
            <p className="line-clamp-3 text-xs text-muted-foreground">
              {aiReasoning}
            </p>
          </InsightCard>
          <InsightCard
            title="Suggested Category"
            tone="primary"
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            {cat?.name ? (
              <div className="space-y-1">
                <p className="text-sm font-semibold">{cat.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  Confidence:{' '}
                  <span className="font-semibold text-success">
                    {Math.round((cat.confidence ?? 0) * 100)}%
                  </span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No suggestion yet.</p>
            )}
          </InsightCard>
          <InsightCard
            title="Detected Anomalies"
            tone={anomalies.length > 0 ? 'destructive' : 'success'}
            icon={<CircleAlert className="h-3.5 w-3.5" />}
          >
            {anomalies.length === 0 ? (
              <p className="text-xs text-muted-foreground">All clear.</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {anomalies.slice(0, 3).map((a, i) => (
                  <Badge
                    key={i}
                    variant="destructive"
                    className="text-[9px]"
                    title={a.message}
                  >
                    {a.type.replace(/_/g, ' ')}
                  </Badge>
                ))}
                {anomalies.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">
                    +{anomalies.length - 3}
                  </span>
                )}
              </div>
            )}
          </InsightCard>
        </div>
      </div>
    </div>
  );
}

function FieldTable({ rows }: { rows: FieldRow[] }) {
  return (
    <table className="w-full table-fixed text-sm">
      <colgroup>
        <col className="w-[34%]" />
        <col />
        <col className="w-[68px]" />
      </colgroup>
      <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
        <tr>
          <th className="px-3 py-2 text-left font-medium">Field</th>
          <th className="px-3 py-2 text-left font-medium">Extracted Value</th>
          <th className="px-2 py-2 text-right font-medium">Conf.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border/40">
        {rows.map((row, i) => (
          <motion.tr
            key={row.label}
            initial={{ opacity: 0, x: -3 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.025 }}
            className="hover:bg-muted/20"
          >
            <td className="px-3 py-2 align-top text-xs text-muted-foreground">
              <div className="flex flex-col gap-1">
                <span className="truncate" title={row.label}>
                  {row.label}
                </span>
                {row.statusBadge && (
                  <Badge
                    variant={row.statusBadge.tone}
                    className="w-fit text-[9px]"
                  >
                    {row.statusBadge.text}
                  </Badge>
                )}
              </div>
            </td>
            <td className="px-3 py-2 align-top">
              <div className="flex min-w-0 items-start gap-1.5">
                <span
                  className="min-w-0 flex-1 truncate text-xs font-semibold"
                  title={row.value}
                >
                  {row.value}
                </span>
                {row.inlineBadge && (
                  <Badge
                    variant={row.inlineBadge.tone}
                    className="shrink-0 text-[9px]"
                  >
                    {row.inlineBadge.text}
                  </Badge>
                )}
              </div>
            </td>
            <td className="px-2 py-2 align-top text-right">
              <ConfidenceCell confidence={row.confidence} />
            </td>
          </motion.tr>
        ))}
      </tbody>
    </table>
  );
}

function ConfidenceCell({ confidence }: { confidence?: number }) {
  if (confidence == null)
    return <span className="text-[10px] text-muted-foreground">—</span>;
  const pct = Math.round(confidence * 100);
  const tone =
    pct >= 90 ? 'text-success' : pct >= 70 ? 'text-warning' : 'text-destructive';
  const dot =
    pct >= 90 ? 'bg-success' : pct >= 70 ? 'bg-warning' : 'bg-destructive';
  return (
    <div className="flex items-center justify-end gap-1.5">
      <span className={cn('text-xs font-semibold tabular-nums', tone)}>
        {pct}%
      </span>
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success' | 'warning' | 'default';
}) {
  const valueTone =
    tone === 'success'
      ? 'text-success'
      : tone === 'warning'
        ? 'text-warning'
        : 'text-foreground';
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn('mt-0.5 text-lg font-bold tabular-nums', valueTone)}>
        {value}
      </p>
    </div>
  );
}

function InsightCard({
  title,
  tone,
  icon,
  children,
}: {
  title: string;
  tone: 'default' | 'primary' | 'success' | 'destructive';
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const border =
    tone === 'primary'
      ? 'border-primary/30'
      : tone === 'success'
        ? 'border-success/30'
        : tone === 'destructive'
          ? 'border-destructive/30'
          : 'border-border/60';
  const bg =
    tone === 'primary'
      ? 'bg-primary/5'
      : tone === 'success'
        ? 'bg-success/5'
        : tone === 'destructive'
          ? 'bg-destructive/5'
          : 'bg-muted/20';
  const iconTone =
    tone === 'primary'
      ? 'text-primary'
      : tone === 'success'
        ? 'text-success'
        : tone === 'destructive'
          ? 'text-destructive'
          : 'text-muted-foreground';
  return (
    <div className={cn('rounded-lg border p-3', border, bg)}>
      <p
        className={cn(
          'mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider',
          iconTone,
        )}
      >
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}
