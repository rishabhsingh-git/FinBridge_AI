'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import {
  PIE_PALETTE,
  chartColors,
  chartTooltipStyle,
} from '@/components/charts/chart-theme';
import { ConfidencePill } from '@/components/review/confidence-pill';
import { CompanyAiInsights } from '@/components/workspace/company-ai-insights';
import { formatDate, formatCurrency } from '@/lib/utils';

function statusTone(status: string): 'success' | 'warning' | 'destructive' | 'default' {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED' || status === 'FAILED') return 'destructive';
  if (status === 'UNDER_REVIEW' || status === 'EXTRACTED') return 'warning';
  return 'default';
}

export default function CompanyWorkspacePage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'company'],
    queryFn: dashboardApi.company,
  });

  const total =
    (data?.pendingDocuments ?? 0) +
    (data?.underReview ?? 0) +
    (data?.approvedDocuments ?? 0);

  return (
    <PageShell
      title="Workspace"
      subtitle="Upload invoices, track AI extraction, and monitor accountant review — you do not perform bookkeeping here."
      actions={
        <Link href="/workspace/upload">
          <Button size="sm" className="gap-2">
            <Upload className="h-4 w-4" /> Upload documents
          </Button>
        </Link>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading || !data ? (
          <>
            <StatSkeleton /><StatSkeleton /><StatSkeleton /><StatSkeleton />
          </>
        ) : (
          <>
            <StatCard
              index={0}
              icon={FileText}
              label="Documents"
              value={String(total)}
              hint="lifetime"
            />
            <StatCard
              index={1}
              icon={Clock}
              label="Awaiting review"
              value={String(data.pendingDocuments + data.underReview)}
              hint={
                data.openClarifications > 0
                  ? `${data.openClarifications} clarification${data.openClarifications === 1 ? '' : 's'} need reply`
                  : data.needsInfoCount > 0
                    ? `${data.needsInfoCount} need your response`
                    : `${data.underReview} with accountant`
              }
            />
            <StatCard
              index={2}
              icon={CheckCircle2}
              label="Approved"
              value={String(data.approvedDocuments)}
              hint="all-time"
            />
            <StatCard
              index={3}
              icon={Wallet}
              label="Monthly spend"
              value={formatCurrency(data.monthlySpend)}
              hint="approved this month"
            />
          </>
        )}
      </div>

      {!isLoading && data?.aiInsights && data.aiInsights.length > 0 && (
        <CompanyAiInsights insights={data.aiInsights} />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Spend trend</CardTitle>
            <CardDescription>Monthly approved spend, last 6 months.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.spendTrend}>
                    <defs>
                      <linearGradient id="spendBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.9} />
                        <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0.4} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.border} />
                    <XAxis
                      dataKey="month"
                      stroke={chartColors.muted}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      stroke={chartColors.muted}
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) =>
                        v >= 100000 ? `${Math.round(v / 100000)}L` : `${Math.round(v / 1000)}K`
                      }
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(v: number) => formatCurrency(v)}
                    />
                    <Bar dataKey="amount" fill="url(#spendBar)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Spend by category</CardTitle>
            <CardDescription>This month, by payment head.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <Skeleton className="h-64 w-full" />
            ) : data.monthlySpendByHead.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No approved spend yet this month.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.monthlySpendByHead}
                      dataKey="amount"
                      nameKey="head"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {data.monthlySpendByHead.map((_, i) => (
                        <Cell key={i} fill={PIE_PALETTE[i % PIE_PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      formatter={(v: number) => formatCurrency(v)}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="-mt-2 space-y-1">
                  {data.monthlySpendByHead.slice(0, 4).map((s, i) => (
                    <div key={s.head} className="flex items-center gap-2 text-xs">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: PIE_PALETTE[i % PIE_PALETTE.length] }}
                      />
                      <span className="flex-1 truncate text-muted-foreground">{s.head}</span>
                      <span className="tabular-nums">{formatCurrency(s.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent documents</CardTitle>
            <CardDescription>
              Latest uploads, AI extractions, and accountant decisions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading &&
              [...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            {data?.recentDocuments.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No documents yet — head to Upload to drop your first invoice.
              </p>
            )}
            {data?.recentDocuments.map((d, i) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: i * 0.04 }}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3 hover:bg-muted/20"
              >
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <FileText className="h-4 w-4" />
                </div>
                <Link href={`/review/${d.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground hover:text-primary">
                    {d.originalName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.type.replace(/_/g, ' ').toLowerCase()} · {formatDate(d.createdAt)}
                  </p>
                </Link>
                {d.confidenceScore > 0 && <ConfidencePill confidence={d.confidenceScore} />}
                <Badge variant={statusTone(d.status)}>{d.status.replace(/_/g, ' ')}</Badge>
              </motion.div>
            ))}
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
          <CardHeader>
            <Badge className="w-fit">
              <Sparkles className="h-3 w-3" /> AI insight
            </Badge>
            <CardTitle className="mt-2 text-lg leading-snug">
              {data
                ? `${data.approvedDocuments} approvals · ${data.pendingDocuments + data.underReview} in flight`
                : 'Computing insights…'}
            </CardTitle>
            <CardDescription className="leading-relaxed">
              {data && data.monthlySpendByHead[0]
                ? `Top expense this month is "${data.monthlySpendByHead[0].head}" at ${formatCurrency(data.monthlySpendByHead[0].amount)}.`
                : 'Upload more documents to see deeper insights.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-success" /> Auto-generated from your activity
            </div>
          </CardContent>
        </Card>
      </div>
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
