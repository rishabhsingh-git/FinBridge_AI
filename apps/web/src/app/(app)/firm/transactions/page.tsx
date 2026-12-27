'use client';

import { useQuery } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PageShell } from '@/components/app/page-shell';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfidencePill } from '@/components/review/confidence-pill';
import { transactionsApi } from '@/lib/transactions-api';
import { companiesApi } from '@/lib/companies-api';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { TransactionDto, TransactionStatus } from '@fin-bridge/types';

const STATUS_OPTIONS: Array<{ value: 'ALL' | TransactionStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'NEEDS_INFO', label: 'Needs info' },
];

const STATUS_VARIANT: Record<
  TransactionStatus,
  'default' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  PENDING: 'warning',
  UNDER_REVIEW: 'warning',
  APPROVED: 'success',
  REJECTED: 'destructive',
  NEEDS_INFO: 'outline',
};

export default function FirmTransactionsPage() {
  const [status, setStatus] = useState<'ALL' | TransactionStatus>('ALL');
  const [companyId, setCompanyId] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', { status, companyId }],
    queryFn: () =>
      transactionsApi.list({
        status: status === 'ALL' ? undefined : status,
        companyId: companyId === 'ALL' ? undefined : companyId,
        limit: 200,
      }),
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

  const filtered = useMemo(() => {
    if (!data) return [];
    const s = search.trim().toLowerCase();
    if (!s) return data;
    return data.filter((t) =>
      [t.vendor, t.invoiceNumber, t.vendorGstin]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(s)),
    );
  }, [data, search]);

  return (
    <PageShell
      title="Transaction Oversight"
      subtitle="Monitor approvals, anomalies, and accountant review activity across all client companies. Use Review for escalations and overrides — accountants handle day-to-day processing."
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
        >
          <option value="ALL">All companies</option>
          {companies?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Search vendor, invoice #, GSTIN…"
          className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="text-xs text-muted-foreground tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Vendor / Invoice</th>
              <th className="px-4 py-3 text-left font-medium">Company</th>
              <th className="px-4 py-3 text-left font-medium">Assigned accountant</th>
              <th className="px-4 py-3 text-left font-medium">Reviewed by</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-left font-medium">Amount</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">AI</th>
              <th className="px-4 py-3 text-right font-medium">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading && (
              <tr>
                <td colSpan={9} className="p-4">
                  <Skeleton className="h-8 w-full" />
                </td>
              </tr>
            )}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center">
                  <Receipt className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-muted-foreground">No transactions match these filters.</p>
                </td>
              </tr>
            )}
            {filtered.map((t) => (
              <TxnRow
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

function TxnRow({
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
          <span className="text-foreground">{assignedAccountant}</span>
        )}
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">
        {t.reviewerName ?? '—'}
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {t.invoiceDate ? formatDate(t.invoiceDate) : '—'}
      </td>
      <td className="px-4 py-3 tabular-nums">
        {t.totalAmount ? formatCurrency(Number(t.totalAmount)) : '—'}
      </td>
      <td className="px-4 py-3">
        <Badge variant={STATUS_VARIANT[t.status]}>{t.status.replace(/_/g, ' ')}</Badge>
      </td>
      <td className="px-4 py-3">
        <ConfidencePill confidence={t.aiConfidence ?? 0} />
      </td>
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
