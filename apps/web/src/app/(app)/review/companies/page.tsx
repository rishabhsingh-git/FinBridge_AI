'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { ReviewPageActions } from '@/components/review/review-page-actions';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { dashboardApi } from '@/lib/dashboard-api';
import { formatDate } from '@/lib/utils';

export default function AssignedCompaniesPage() {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'accountant', 'all'],
    queryFn: () => dashboardApi.accountant(),
  });

  return (
    <PageShell
      title="Assigned Companies"
      subtitle="Your client portfolio — open a company to review its queue and documents."
      actions={<ReviewPageActions />}
    >
      <div className="overflow-hidden rounded-lg border border-border/60">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Company</th>
              <th className="px-4 py-3 text-left font-medium">Pending</th>
              <th className="px-4 py-3 text-left font-medium">High risk</th>
              <th className="px-4 py-3 text-left font-medium">Avg confidence</th>
              <th className="px-4 py-3 text-left font-medium">Last upload</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading && (
              <tr>
                <td colSpan={5} className="p-4">
                  <Skeleton className="h-8 w-full" />
                </td>
              </tr>
            )}
            {!isLoading && data?.companies.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center">
                  <Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-muted-foreground">No companies assigned yet.</p>
                </td>
              </tr>
            )}
            {data?.companies.map((c) => (
              <tr
                key={c.id}
                className="cursor-pointer hover:bg-muted/20"
                onClick={() => router.push(`/review/companies/${c.id}`)}
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/review/companies/${c.id}`}
                    className="font-medium text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {c.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {c.pendingReview > 0 ? (
                    <Badge variant="warning">{c.pendingReview}</Badge>
                  ) : (
                    <span className="text-muted-foreground">Cleared</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {c.highAnomalyCount > 0 ? c.highAnomalyCount : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {c.pendingReview > 0 ? `${Math.round(c.avgConfidence * 100)}%` : '—'}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {c.lastUploadAt ? formatDate(c.lastUploadAt) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
