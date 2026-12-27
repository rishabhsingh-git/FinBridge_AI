'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Building2, Inbox } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfidencePill } from '@/components/review/confidence-pill';
import { dashboardApi } from '@/lib/dashboard-api';
import { formatDate } from '@/lib/utils';

const HEALTH_VARIANT: Record<string, 'success' | 'warning' | 'destructive'> = {
  HEALTHY: 'success',
  ATTENTION: 'warning',
  AT_RISK: 'destructive',
};

export default function FirmOperationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'firm'],
    queryFn: dashboardApi.firm,
  });

  return (
    <PageShell
      title="Operations control center"
      subtitle="Company health, escalations, and items that need firm-level attention."
    >
      <div className="space-y-8">
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Company health</h2>
          </div>
          <div className="overflow-hidden rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Company</th>
                  <th className="px-4 py-3 text-left font-medium">Pending docs</th>
                  <th className="px-4 py-3 text-left font-medium">High risk</th>
                  <th className="px-4 py-3 text-left font-medium">Last upload</th>
                  <th className="px-4 py-3 text-left font-medium">Accountant</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading && (
                  <tr>
                    <td colSpan={7} className="p-4">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                )}
                {!isLoading && data?.companyHealth.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      No companies onboarded yet.
                    </td>
                  </tr>
                )}
                {data?.companyHealth.map((row) => (
                  <tr key={row.companyId} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{row.companyName}</td>
                    <td className="px-4 py-3 tabular-nums">{row.pendingDocs}</td>
                    <td className="px-4 py-3 tabular-nums">{row.highRisk}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.lastUploadAt ? formatDate(row.lastUploadAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.primaryAccountant ?? (
                        <span className="text-destructive">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{row.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={HEALTH_VARIANT[row.health] ?? 'outline'}>{row.health}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center gap-2">
            <Inbox className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Unassigned & escalated</h2>
          </div>
          <div className="overflow-hidden rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Document</th>
                  <th className="px-4 py-3 text-left font-medium">Company</th>
                  <th className="px-4 py-3 text-left font-medium">Reason</th>
                  <th className="px-4 py-3 text-left font-medium">AI</th>
                  <th className="px-4 py-3 text-right font-medium">Open</th>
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
                {!isLoading && data?.escalations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No escalations — queue is clear.
                    </td>
                  </tr>
                )}
                {data?.escalations.map((e) => (
                  <tr key={e.documentId} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{e.documentName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{e.companyName}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs">
                        {e.reason.includes('No accountant') && (
                          <AlertTriangle className="h-3 w-3 text-destructive" />
                        )}
                        {e.reason}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ConfidencePill confidence={e.confidenceScore} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/review/${e.documentId}`}
                        className="text-xs text-primary hover:underline"
                      >
                        Review →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
