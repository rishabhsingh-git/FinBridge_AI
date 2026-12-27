'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { TransactionStatus } from '@fin-bridge/types';
import { companiesApi } from '@/lib/companies-api';
import { transactionsApi } from '@/lib/transactions-api';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';

function statusTone(s: string): 'success' | 'warning' | 'destructive' | 'default' {
  if (s === 'APPROVED') return 'success';
  if (s === 'REJECTED') return 'destructive';
  if (s === 'UNDER_REVIEW' || s === 'NEEDS_INFO') return 'warning';
  return 'default';
}

export function TransactionsTable({
  status,
  title,
  companyId,
  showCompany = false,
}: {
  status?: TransactionStatus;
  title: string;
  companyId?: string;
  showCompany?: boolean;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['transactions', status ?? 'all', companyId ?? 'all'],
    queryFn: () => transactionsApi.list({ status, companyId, limit: 50 }),
  });

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
    enabled: showCompany,
  });

  const companyMap = useMemo(
    () => new Map(companies?.map((c) => [c.id, c.name]) ?? []),
    [companies],
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border/60">
      <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      {isLoading && <Skeleton className="m-4 h-40 w-full" />}
      {!isLoading && data?.length === 0 && (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">
          No transactions yet.
        </p>
      )}
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 text-left font-medium">Vendor</th>
            {showCompany && (
              <th className="px-4 py-3 text-left font-medium">Company</th>
            )}
            <th className="px-4 py-3 text-left font-medium">Invoice #</th>
            <th className="px-4 py-3 text-left font-medium">Amount</th>
            <th className="px-4 py-3 text-left font-medium">Status</th>
            <th className="px-4 py-3 text-left font-medium">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {data?.map((t) => (
            <tr key={t.id} className="hover:bg-muted/20">
              <td className="px-4 py-3 font-medium">
                <Link href={`/review/${t.documentId}`} className="text-primary hover:underline">
                  {t.vendor ?? '—'}
                </Link>
              </td>
              {showCompany && (
                <td className="px-4 py-3 text-muted-foreground">
                  {companyMap.get(t.companyId) ?? '—'}
                </td>
              )}
              <td className="px-4 py-3 text-muted-foreground">{t.invoiceNumber ?? '—'}</td>
              <td className="px-4 py-3 font-mono tabular-nums">
                {formatCurrency(Number(t.totalAmount), t.currency || 'INR')}
              </td>
              <td className="px-4 py-3">
                <Badge variant={statusTone(t.status)}>{t.status.replace(/_/g, ' ')}</Badge>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {t.invoiceDate ? formatDate(t.invoiceDate) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
