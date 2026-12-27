'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import type { DocumentStatus } from '@fin-bridge/types';
import { documentsApi } from '@/lib/documents-api';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfidencePill } from '@/components/review/confidence-pill';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth-store';
import { ROLES } from '@fin-bridge/types';

function reviewHref(id: string, role: string) {
  if (
    role === ROLES.ACCOUNTANT ||
    role === ROLES.FIRM_ADMIN ||
    role === ROLES.COMPANY_ADMIN ||
    role === ROLES.COMPANY_USER
  ) {
    return `/review/${id}`;
  }
  return `/workspace/documents`;
}

function statusTone(s: string): 'success' | 'warning' | 'destructive' | 'default' {
  if (s === 'APPROVED') return 'success';
  if (s === 'REJECTED' || s === 'FAILED') return 'destructive';
  if (s === 'UNDER_REVIEW' || s === 'EXTRACTED') return 'warning';
  return 'default';
}

export function DocumentsTable({
  status,
  title,
  companyId,
  showCompany = false,
}: {
  status?: DocumentStatus;
  title: string;
  companyId?: string;
  showCompany?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ['documents', status ?? 'all', companyId ?? 'all'],
    queryFn: () => documentsApi.list({ status, companyId, limit: 50 }),
  });

  return (
    <div className="overflow-hidden rounded-lg border border-border/60">
      <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      {isLoading && <Skeleton className="m-4 h-40 w-full" />}
      {!isLoading && data?.length === 0 && (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">
          No documents yet.
        </p>
      )}
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 text-left font-medium">Document</th>
            {showCompany && (
              <th className="px-4 py-3 text-left font-medium">Company</th>
            )}
            <th className="px-4 py-3 text-left font-medium">Type</th>
            <th className="px-4 py-3 text-left font-medium">Status</th>
            <th className="px-4 py-3 text-left font-medium">Confidence</th>
            <th className="px-4 py-3 text-left font-medium">Uploaded</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {data?.map((d) => (
            <tr key={d.id} className="hover:bg-muted/20">
              <td className="px-4 py-3">
                <Link
                  href={reviewHref(d.id, user?.role ?? '')}
                  className="flex items-center gap-2 font-medium text-primary hover:underline"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate max-w-[200px]">{d.originalName}</span>
                </Link>
              </td>
              {showCompany && (
                <td className="px-4 py-3 text-muted-foreground">
                  {d.companyName ?? '—'}
                </td>
              )}
              <td className="px-4 py-3 text-muted-foreground">
                {d.type.replace(/_/g, ' ')}
              </td>
              <td className="px-4 py-3">
                {d.transactionStatus === 'NEEDS_INFO' ? (
                  <Badge variant="warning">Action required</Badge>
                ) : (
                  <Badge variant={statusTone(d.status)}>{d.status.replace(/_/g, ' ')}</Badge>
                )}
              </td>
              <td className="px-4 py-3">
                <ConfidencePill confidence={d.confidenceScore} />
              </td>
              <td className="px-4 py-3 text-muted-foreground">{formatDate(d.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
