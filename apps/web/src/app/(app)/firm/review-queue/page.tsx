'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Inbox, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PageShell } from '@/components/app/page-shell';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfidencePill } from '@/components/review/confidence-pill';
import { transactionsApi } from '@/lib/transactions-api';
import { companiesApi } from '@/lib/companies-api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { TransactionDto } from '@fin-bridge/types';
import { isSupervisoryQueueItem } from '@fin-bridge/types';

const TABS = [
  {
    key: 'LOW_CONFIDENCE' as const,
    label: 'Low confidence',
    description: 'AI confidence below 70% — supervisory review recommended.',
    icon: AlertTriangle,
  },
  {
    key: 'PENDING' as const,
    label: 'Stuck / unassigned',
    description: 'Pending with no accountant progress — intervene or reassign.',
    icon: Inbox,
  },
  {
    key: 'NEEDS_INFO' as const,
    label: 'Needs info',
    description: 'Company action requested — monitor resolution.',
    icon: Sparkles,
  },
];

type TabKey = (typeof TABS)[number]['key'];

export default function FirmReviewQueuePage() {
  const [tab, setTab] = useState<TabKey>('LOW_CONFIDENCE');

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', 'queue'],
    queryFn: () => transactionsApi.list({ limit: 500 }),
  });

  const companyMap = useMemo(
    () => new Map(companies?.map((c) => [c.id, c.name]) ?? []),
    [companies],
  );

  const accountantByCompany = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of companies ?? []) {
      const names = c.assignedAccountants?.map((a) => a.name).filter(Boolean);
      if (names?.length) m.set(c.id, names.join(', '));
    }
    return m;
  }, [companies]);

  const supervisoryOpts = (t: TransactionDto) => ({
    companyUnassigned: !accountantByCompany.has(t.companyId),
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    if (tab === 'LOW_CONFIDENCE') {
      return data
        .filter(
          (t) =>
            (t.aiConfidence ?? 0) < 0.7 &&
            t.status !== 'APPROVED' &&
            isSupervisoryQueueItem(t, supervisoryOpts(t)),
        )
        .sort((a, b) => (a.aiConfidence ?? 0) - (b.aiConfidence ?? 0));
    }
    if (tab === 'PENDING') {
      return data
        .filter(
          (t) =>
            (t.status === 'PENDING' || t.status === 'UNDER_REVIEW') &&
            isSupervisoryQueueItem(t, supervisoryOpts(t)) &&
            !t.accountantTouchedAt,
        )
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }
    return data.filter(
      (t) => t.status === 'NEEDS_INFO' && isSupervisoryQueueItem(t, supervisoryOpts(t)),
    );
  }, [data, tab, accountantByCompany]);

  const counts = useMemo(() => {
    if (!data) return { LOW_CONFIDENCE: 0, PENDING: 0, NEEDS_INFO: 0 };
    return {
      LOW_CONFIDENCE: data.filter(
        (t) =>
          (t.aiConfidence ?? 0) < 0.7 &&
          t.status !== 'APPROVED' &&
          isSupervisoryQueueItem(t, supervisoryOpts(t)),
      ).length,
      PENDING: data.filter(
        (t) =>
          (t.status === 'PENDING' || t.status === 'UNDER_REVIEW') &&
          isSupervisoryQueueItem(t, supervisoryOpts(t)) &&
          !t.accountantTouchedAt,
      ).length,
      NEEDS_INFO: data.filter(
        (t) => t.status === 'NEEDS_INFO' && isSupervisoryQueueItem(t, supervisoryOpts(t)),
      ).length,
    };
  }, [data, accountantByCompany]);

  return (
    <PageShell
      title="Escalation Queue"
      subtitle="Low-confidence and high-risk invoices requiring supervisory review. Accountants handle routine approvals — use this queue for escalations and overrides."
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          const count = counts[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'group rounded-lg border p-4 text-left transition-all',
                active
                  ? 'border-primary bg-primary/5 shadow-[0_0_0_3px_hsl(var(--primary)/0.12)]'
                  : 'border-border/60 hover:bg-muted/40',
              )}
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={cn(
                    'h-4 w-4',
                    active ? 'text-primary' : 'text-muted-foreground',
                  )}
                />
                <p className="text-sm font-medium">{t.label}</p>
                <Badge variant={active ? 'default' : 'outline'} className="ml-auto text-[10px]">
                  {count}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-lg border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Vendor</th>
              <th className="px-4 py-3 text-left font-medium">Company</th>
              <th className="px-4 py-3 text-left font-medium">Assigned accountant</th>
              <th className="px-4 py-3 text-left font-medium">Amount</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">AI</th>
              <th className="px-4 py-3 text-left font-medium">Created</th>
              <th className="px-4 py-3 text-right font-medium">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading && (
              <tr>
                <td colSpan={8} className="p-4">
                  <Skeleton className="h-8 w-full" />
                </td>
              </tr>
            )}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center">
                  <Sparkles className="mx-auto mb-2 h-8 w-8 text-success" />
                  <p className="text-muted-foreground">Escalation queue clear — nothing flagged.</p>
                </td>
              </tr>
            )}
            {filtered.map((t) => (
              <QueueRow
                key={t.id}
                t={t}
                companyName={companyMap.get(t.companyId) ?? '—'}
                assignedAccountant={accountantByCompany.get(t.companyId) ?? 'Unassigned'}
              />
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}

function QueueRow({
  t,
  companyName,
  assignedAccountant,
}: {
  t: TransactionDto;
  companyName: string;
  assignedAccountant: string;
}) {
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-3">
        <p className="font-medium">{t.vendor ?? '—'}</p>
        <p className="font-mono text-[10px] text-muted-foreground">
          {t.invoiceNumber ?? '—'}
        </p>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{companyName}</td>
      <td className="px-4 py-3 text-xs">
        {assignedAccountant === 'Unassigned' ? (
          <span className="text-destructive">{assignedAccountant}</span>
        ) : (
          assignedAccountant
        )}
      </td>
      <td className="px-4 py-3 tabular-nums">
        {t.totalAmount ? formatCurrency(Number(t.totalAmount)) : '—'}
      </td>
      <td className="px-4 py-3">
        <Badge variant="outline">{t.status.replace(/_/g, ' ')}</Badge>
      </td>
      <td className="px-4 py-3">
        <ConfidencePill confidence={t.aiConfidence ?? 0} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">{formatDate(t.createdAt)}</td>
      <td className="px-4 py-3 text-right">
        {t.documentId ? (
          <Link
            href={`/review/${t.documentId}`}
            prefetch
            className="text-xs text-primary underline-offset-2 hover:underline"
          >
            Review →
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  );
}
