'use client';

import { useQuery } from '@tanstack/react-query';
import { Calendar, CreditCard } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi } from '@/lib/billing-api';
import { tenantsApi } from '@/lib/tenants-api';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function PlatformPlansPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'admin', 'subscriptions'],
    queryFn: billingApi.allSubscriptions,
  });
  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.list,
  });

  const tenantMetrics = new Map(tenants?.map((t) => [t.id, t.metrics]) ?? []);

  const stats = {
    total: data?.length ?? 0,
    active: data?.filter((s) => s.status === 'ACTIVE').length ?? 0,
    trial: data?.filter((s) => s.status === 'PENDING').length ?? 0,
    mrr: data?.reduce((sum, s) => sum + (s.status === 'ACTIVE' ? s.amount / 100 : 0), 0) ?? 0,
  };

  return (
    <PageShell
      title="Platform subscriptions"
      subtitle="Plan status and usage limits per firm. Powered by Razorpay."
    >
      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <StatCard
          label="Total subscriptions"
          value={String(stats.total)}
          hint="across all tenants"
        />
        <StatCard
          label="Active"
          value={String(stats.active)}
          hint={`${((stats.active / Math.max(1, stats.total)) * 100).toFixed(0)}% active`}
        />
        <StatCard label="Trials" value={String(stats.trial)} hint="waiting to activate" />
        <StatCard
          label="Monthly revenue"
          value={formatCurrency(stats.mrr)}
          hint="from active subs"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All firm subscriptions</CardTitle>
          <CardDescription>
            Manage and monitor subscriptions across every firm on the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Firm</th>
                  <th className="px-4 py-3 text-left font-medium">Plan</th>
                  <th className="px-4 py-3 text-left font-medium">Interval</th>
                  <th className="px-4 py-3 text-left font-medium">Amount</th>
                  <th className="px-4 py-3 text-left font-medium">Invoices (mo)</th>
                  <th className="px-4 py-3 text-left font-medium">Limit</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Period</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading &&
                  [...Array(8)].map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="px-4 py-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    </tr>
                  ))}
                {!isLoading && data?.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                      No subscriptions yet.
                    </td>
                  </tr>
                )}
                {data?.map((sub) => {
                  const m = tenantMetrics.get(sub.tenantId);
                  return (
                  <tr key={sub.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {sub.tenantName || 'Unknown firm'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{sub.plan}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {sub.interval}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm">
                      {formatCurrency(sub.amount / 100)}
                    </td>
                    <td className="px-4 py-3">{m?.invoicesProcessed ?? 0}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {m?.invoiceLimit === -1 ? 'Unlimited' : m?.invoiceLimit ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          sub.status === 'ACTIVE'
                            ? 'success'
                            : sub.status === 'CANCELLED'
                              ? 'destructive'
                              : sub.status === 'PENDING'
                                ? 'warning'
                                : 'default'
                        }
                      >
                        {sub.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {sub.currentPeriodStart && sub.currentPeriodEnd ? (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          <span>
                            {formatDate(sub.currentPeriodStart)} –{' '}
                            {formatDate(sub.currentPeriodEnd)}
                          </span>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <CreditCard className="h-4 w-4 text-primary" />
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      </div>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}
