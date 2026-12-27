'use client';

import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import type { DocumentDto, TransactionDto, UpdateTransactionRequest } from '@fin-bridge/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ConfidencePill } from './confidence-pill';
import { transactionsApi } from '@/lib/transactions-api';
import { extractApiError } from '@/lib/api-client';

interface ExtractionFieldsProps {
  document: DocumentDto;
  transaction: TransactionDto;
  onUpdated: (t: TransactionDto) => void;
  readOnly?: boolean;
}

const FIELDS_OF_INTEREST = ['vendor', 'invoiceNumber', 'invoiceDate', 'totalAmount', 'taxableAmount', 'taxAmount'];

function fieldConfidence(doc: DocumentDto, field: string): number | null {
  const meta = doc.aiMeta as { fieldConfidence?: Record<string, number> } | null | undefined;
  return meta?.fieldConfidence?.[field] ?? null;
}

export function ExtractionFields({
  document,
  transaction,
  onUpdated,
  readOnly = false,
}: ExtractionFieldsProps) {
  const [form, setForm] = useState<UpdateTransactionRequest>({
    vendor: transaction.vendor ?? '',
    vendorGstin: transaction.vendorGstin ?? '',
    invoiceNumber: transaction.invoiceNumber ?? '',
    invoiceDate: transaction.invoiceDate ?? '',
    dueDate: transaction.dueDate ?? '',
    taxableAmount: transaction.taxableAmount,
    taxAmount: transaction.taxAmount,
    totalAmount: transaction.totalAmount,
    currency: transaction.currency,
    notes: transaction.notes ?? '',
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setForm({
      vendor: transaction.vendor ?? '',
      vendorGstin: transaction.vendorGstin ?? '',
      invoiceNumber: transaction.invoiceNumber ?? '',
      invoiceDate: transaction.invoiceDate ?? '',
      dueDate: transaction.dueDate ?? '',
      taxableAmount: transaction.taxableAmount,
      taxAmount: transaction.taxAmount,
      totalAmount: transaction.totalAmount,
      currency: transaction.currency,
      notes: transaction.notes ?? '',
    });
    setDirty(false);
  }, [transaction.id]);

  const update = useMutation({
    mutationFn: () => transactionsApi.update(transaction.id, form),
    onSuccess: (res) => {
      onUpdated(res);
      setDirty(false);
      toast.success('Saved');
    },
    onError: (err) => toast.error('Save failed', { description: extractApiError(err) }),
  });

  const set = <K extends keyof UpdateTransactionRequest>(key: K, value: UpdateTransactionRequest[K]) => {
    setForm((p) => ({ ...p, [key]: value }));
    setDirty(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold tracking-tight">Extracted fields</h3>
          {document.confidenceScore != null && (
            <ConfidencePill confidence={document.confidenceScore} />
          )}
        </div>
        {!readOnly && (
          <Button
            size="sm"
            onClick={() => update.mutate()}
            disabled={!dirty || update.isPending}
            className="gap-1.5"
          >
            {update.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : dirty ? (
              <Save className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {update.isPending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
          </Button>
        )}
      </div>

      {readOnly && (
        <p className="text-xs text-muted-foreground">
          View only — your accountant will verify and correct fields before approval.
        </p>
      )}
      <fieldset disabled={readOnly} className="grid grid-cols-2 gap-3 border-0 p-0 m-0 min-w-0">
        <FieldRow label="Vendor" confidence={fieldConfidence(document, 'vendor')}>
          <Input
            value={form.vendor ?? ''}
            disabled={readOnly}
            onChange={(e) => set('vendor', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="GSTIN">
          <Input
            value={form.vendorGstin ?? ''}
            onChange={(e) => set('vendorGstin', e.target.value)}
            placeholder="29ABCDE…"
          />
        </FieldRow>
        <FieldRow label="Invoice #" confidence={fieldConfidence(document, 'invoiceNumber')}>
          <Input
            value={form.invoiceNumber ?? ''}
            onChange={(e) => set('invoiceNumber', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Invoice date" confidence={fieldConfidence(document, 'invoiceDate')}>
          <Input
            type="date"
            value={form.invoiceDate ?? ''}
            onChange={(e) => set('invoiceDate', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Due date">
          <Input
            type="date"
            value={form.dueDate ?? ''}
            onChange={(e) => set('dueDate', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Currency">
          <Input
            value={form.currency ?? 'INR'}
            onChange={(e) => set('currency', e.target.value)}
          />
        </FieldRow>
      </fieldset>

      <fieldset disabled={readOnly} className="grid grid-cols-3 gap-3 border-0 p-0 m-0 min-w-0">
        <FieldRow label="Taxable amount" confidence={fieldConfidence(document, 'taxableAmount')}>
          <Input
            inputMode="decimal"
            value={form.taxableAmount ?? ''}
            onChange={(e) => set('taxableAmount', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Tax amount" confidence={fieldConfidence(document, 'taxAmount')}>
          <Input
            inputMode="decimal"
            value={form.taxAmount ?? ''}
            onChange={(e) => set('taxAmount', e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Total" confidence={fieldConfidence(document, 'totalAmount')}>
          <Input
            inputMode="decimal"
            value={form.totalAmount ?? ''}
            onChange={(e) => set('totalAmount', e.target.value)}
            className="font-mono font-semibold"
          />
        </FieldRow>
      </fieldset>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold tracking-tight">Line items</h3>
          <Badge variant="outline">{transaction.lineItems.length}</Badge>
        </div>
        <div className="overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Description</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Rate</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {transaction.lineItems.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">
                    No line items extracted
                  </td>
                </tr>
              )}
              {transaction.lineItems.map((li, i) => (
                <tr key={i}>
                  <td className="px-3 py-2">{li.description}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{li.quantity ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {li.unitPrice != null ? li.unitPrice.toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {li.amount.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <FieldRow label="Notes">
        <Textarea
          rows={3}
          placeholder="Add a note for the audit trail…"
          value={form.notes ?? ''}
          onChange={(e) => set('notes', e.target.value)}
        />
      </FieldRow>
    </div>
  );
}

function FieldRow({
  label,
  confidence,
  children,
}: {
  label: string;
  confidence?: number | null;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {label}
        </Label>
        <ConfidencePill confidence={confidence ?? undefined} />
      </div>
      {children}
    </div>
  );
}
