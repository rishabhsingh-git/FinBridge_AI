'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { DocumentDto, TransactionDto } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ConfidencePill } from './confidence-pill';
import { paymentHeadsApi, type PaymentHeadNode } from '@/lib/payment-heads-api';
import { transactionsApi } from '@/lib/transactions-api';
import { extractApiError } from '@/lib/api-client';
import { AiLearningBanner } from './ai-learning-banner';

interface TransactionCategoryFieldsProps {
  document: DocumentDto;
  transaction: TransactionDto;
  onUpdated: (t: TransactionDto) => void;
  readOnly?: boolean;
}

type CategorySuggestion = {
  paymentHeadCode: string;
  paymentHeadName: string;
  subHeadCode?: string;
  subHeadName?: string;
  reason?: string;
  confidence?: number;
};

function readSuggestions(
  transaction: TransactionDto,
  document?: DocumentDto,
): CategorySuggestion[] {
  const fromTxn = (
    transaction.aiSuggestions as { categorySuggestions?: CategorySuggestion[] } | null
  )?.categorySuggestions;
  if (fromTxn?.length) return fromTxn;
  const fromDoc = (
    document?.aiMeta as { categorySuggestions?: CategorySuggestion[] } | null
  )?.categorySuggestions;
  return fromDoc ?? [];
}

function resolveSuggestion(
  tree: PaymentHeadNode[],
  s: CategorySuggestion,
): { headId: string; subId: string } | null {
  const main =
    tree.find((h) => h.code === s.paymentHeadCode) ||
    tree.find((h) => h.name.toLowerCase() === s.paymentHeadName.toLowerCase());
  if (!main) return null;

  let subId = '';
  if (s.subHeadCode || s.subHeadName) {
    const sub =
      main.children?.find((c) => c.code === s.subHeadCode) ||
      main.children?.find(
        (c) =>
          s.subHeadName && c.name.toLowerCase() === s.subHeadName.toLowerCase(),
      );
    subId = sub?.id ?? '';
  }
  return { headId: main.id, subId };
}

export function TransactionCategoryFields({
  document,
  transaction,
  onUpdated,
  readOnly = false,
}: TransactionCategoryFieldsProps) {
  const { data: tree, isLoading } = useQuery({
    queryKey: ['payment-heads'],
    queryFn: paymentHeadsApi.list,
  });

  const suggestions = useMemo(
    () => readSuggestions(transaction, document),
    [transaction.aiSuggestions, document?.aiMeta],
  );
  const top = suggestions[0];

  const [headId, setHeadId] = useState(transaction.paymentHeadId ?? '');
  const [subId, setSubId] = useState(transaction.subHeadId ?? '');
  const [learningBanner, setLearningBanner] = useState<{
    vendor: string;
    headName: string;
    subHeadName?: string | null;
  } | null>(null);

  useEffect(() => {
    setHeadId(transaction.paymentHeadId ?? '');
    setSubId(transaction.subHeadId ?? '');
  }, [transaction.id, transaction.paymentHeadId, transaction.subHeadId]);

  useEffect(() => {
    if (!tree?.length || !top) return;
    const resolved = resolveSuggestion(tree, top);
    if (!resolved) return;

    setHeadId((prev) => prev || resolved.headId);
    setSubId((prev) => {
      if (prev) return prev;
      return resolved.subId;
    });
  }, [tree, top, transaction.id]);

  useEffect(() => {
    if (!tree?.length || !top || !headId || subId) return;
    const selected = tree.find((h) => h.id === headId);
    if (!selected) return;
    const headMatches =
      selected.code === top.paymentHeadCode ||
      selected.name.toLowerCase() === top.paymentHeadName.toLowerCase();
    if (!headMatches) return;
    const resolved = resolveSuggestion(tree, top);
    if (resolved?.subId) setSubId(resolved.subId);
  }, [tree, top, headId, subId]);

  const selectedHead = tree?.find((h) => h.id === headId);
  const subOptions = selectedHead?.children ?? [];

  const dirty =
    headId !== (transaction.paymentHeadId ?? '') ||
    subId !== (transaction.subHeadId ?? '');

  const save = useMutation({
    mutationFn: () =>
      transactionsApi.update(transaction.id, {
        paymentHeadId: headId || null,
        subHeadId: subId || null,
      }),
    onSuccess: (res) => {
      const wasCategoryChange =
        res.paymentHeadId !== transaction.paymentHeadId ||
        res.subHeadId !== transaction.subHeadId;
      onUpdated(res);
      toast.success('Classification saved');
      if (wasCategoryChange && res.vendor?.trim() && res.paymentHeadName) {
        setLearningBanner({
          vendor: res.vendor.trim(),
          headName: res.paymentHeadName,
          subHeadName: res.subHeadName,
        });
      }
    },
    onError: (err) =>
      toast.error('Could not save classification', {
        description: extractApiError(err),
      }),
  });

  const applySuggestion = (s: CategorySuggestion) => {
    if (!tree) return;
    const resolved = resolveSuggestion(tree, s);
    if (!resolved) {
      toast.error('Suggested payment head not found in your chart');
      return;
    }
    setHeadId(resolved.headId);
    setSubId(resolved.subId);
    if (s.subHeadName && !resolved.subId) {
      toast.message('Payment head applied', {
        description: 'No matching sub-head in chart — pick one manually.',
      });
    }
  };

  return (
    <div className="space-y-3">
      {learningBanner && (
        <AiLearningBanner
          vendor={learningBanner.vendor}
          headName={learningBanner.headName}
          subHeadName={learningBanner.subHeadName}
          onDismiss={() => setLearningBanner(null)}
        />
      )}
    <div className="space-y-3 rounded-lg border border-primary/25 bg-primary/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-tight">Accounting classification</h3>
        </div>
        {top?.confidence != null && <ConfidencePill confidence={top.confidence} />}
      </div>

      {top && (
        <div className="rounded-md border border-border/60 bg-card/60 p-2.5 text-xs">
          <p className="font-medium text-foreground">AI matched this invoice to</p>
          <p className="mt-1 text-sm font-medium text-primary">
            {top.paymentHeadName}
            {top.subHeadName ? (
              <>
                <span className="text-muted-foreground"> → </span>
                {top.subHeadName}
              </>
            ) : (
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                (pick a sub-head below)
              </span>
            )}
          </p>
          <ul className="mt-2 list-inside list-disc space-y-0.5 text-muted-foreground">
            <li>Vendor &amp; line-item keywords</li>
            <li>Your firm&apos;s payment head chart</li>
            <li>Prior vendor classifications</li>
          </ul>
          {top.reason && <p className="mt-2 text-muted-foreground">{top.reason}</p>}
          {!readOnly && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2 h-7 text-xs"
              onClick={() => applySuggestion(top)}
            >
              Apply AI classification
            </Button>
          )}
        </div>
      )}

      {isLoading && <p className="text-xs text-muted-foreground">Loading chart…</p>}

      {!isLoading && tree && tree.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No payment heads configured. Firm admin can add them under Expense categories.
        </p>
      )}

      {tree && tree.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Payment head
            </Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-70"
              value={headId}
              disabled={readOnly}
              onChange={(e) => {
                setHeadId(e.target.value);
                setSubId('');
              }}
            >
              <option value="">— Select —</option>
              {tree.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Sub-head
            </Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-70"
              value={subId}
              disabled={readOnly || !headId || subOptions.length === 0}
              onChange={(e) => setSubId(e.target.value)}
            >
              <option value="">
                {subOptions.length === 0 ? 'No sub-heads' : '— Select —'}
              </option>
              {subOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {(transaction.paymentHeadName || selectedHead) && (
        <p className="text-xs text-muted-foreground">
          Saved:{' '}
          <Badge variant="outline" className="text-[10px]">
            {transaction.paymentHeadName ?? selectedHead?.name}
            {(transaction.subHeadName ||
              subOptions.find((s) => s.id === subId)?.name) &&
              ` → ${transaction.subHeadName ?? subOptions.find((s) => s.id === subId)?.name}`}
          </Badge>
        </p>
      )}

      {!readOnly && (
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={!dirty || save.isPending || !headId}
            onClick={() => save.mutate()}
            className="gap-1.5"
          >
            {save.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Save classification
          </Button>
        </div>
      )}
      {readOnly && (
        <p className="text-xs text-muted-foreground">
          Classification is managed by your accountant after review.
        </p>
      )}
    </div>
    </div>
  );
}
