'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  FileText,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageShell } from '@/components/app/page-shell';
import { StatCard } from '@/components/app/stat-card';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { dashboardApi } from '@/lib/dashboard-api';
import { chartColors, chartTooltipStyle } from '@/components/charts/chart-theme';
import { formatDate } from '@/lib/utils';

export default function PlatformOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'platform'],
    queryFn: dashboardApi.platform,
  });

  return (
    <PageShell
      title="Platform Overview"
      subtitle="Health, growth, and tenant activity across all FinBridge firms."
      actions={
        <Button asChild>
          <Link href="/platform/firms">Manage firms</Link>
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {isLoading || !data ? (
          <>
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
          </>
        ) : (
          <>
            <StatCard
              index={0}
              icon={Building2}
              label="Total firms"
              value={String(data.totalTenants)}
              hint={`${data.activeTenants} active`}
            />
            <StatCard
              index={1}
              icon={Building2}
              label="Active firms"
              value={String(data.activeTenants)}
              hint={`${data.trialTenants} on trial`}
            />
            <StatCard
              index={2}
              icon={Building2}
              label="Total companies"
              value={String(data.totalCompanies)}
              hint="client companies"
            />
            <StatCard
              index={3}
              icon={Users}
              label="Total users"
              value={data.totalUsers.toLocaleString('en-IN')}
              hint="all roles"
            />
            <StatCard
              index={4}
              icon={FileText}
              label="Invoices processed"
              value={data.invoicesProcessed.toLocaleString('en-IN')}
              hint="this month"
            />
            <StatCard
              index={5}
              icon={Sparkles}
              label="AI extractions"
              value={data.aiExtractionCount.toLocaleString('en-IN')}
              hint="all time"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Document processing — last 14 days</CardTitle>
            <CardDescription>
              Daily document volume across every firm on the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.tenantActivity}>
                    <defs>
                      <linearGradient id="docGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.5} />
                        <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.border} />
                    <XAxis
                      dataKey="date"
                      stroke={chartColors.muted}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) =>
                        new Date(v).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })
                      }
                    />
                    <YAxis stroke={chartColors.muted} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="documents"
                      stroke={chartColors.primary}
                      strokeWidth={2}
                      fill="url(#docGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Platform activity
            </CardTitle>
            <CardDescription>Latest actions across all firms.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : data.activityFeed.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <ul className="max-h-64 space-y-3 overflow-y-auto scrollbar-thin text-sm">
                {data.activityFeed.map((item) => (
                  <li key={item.id} className="border-b border-border/40 pb-2 last:border-0">
                    <p className="font-medium text-foreground">{item.summary}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.actorName ?? 'System'} · {formatDate(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent firms</CardTitle>
            <CardDescription>Newest tenants onboarded onto FinBridge.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/platform/firms">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Firm</th>
                  <th className="px-4 py-3 text-left font-medium">Plan</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading && (
                  <tr>
                    <td colSpan={4} className="px-4 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                )}
                {data?.recentTenants.map((t) => (
                  <tr key={t.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium text-foreground">{t.name}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{t.plan}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          t.status === 'TRIAL'
                            ? 'warning'
                            : t.status === 'ACTIVE'
                              ? 'success'
                              : 'default'
                        }
                      >
                        {t.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(t.createdAt)}
                    </td>
                  </tr>
                ))}
                {data && data.recentTenants.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                      No firms yet.{' '}
                      <Link href="/platform/firms" className="text-primary underline">
                        Create one
                      </Link>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}

function StatSkeleton() {
  return (
    <Card className="p-5">
      <Skeleton className="mb-3 h-3 w-20" />
      <Skeleton className="mb-2 h-8 w-24" />
      <Skeleton className="h-3 w-32" />
    </Card>
  );
}
