'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Building2,
  ClipboardCheck,
  FileText,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Zap,
} from 'lucide-react';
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
import { ConfidencePill } from '@/components/review/confidence-pill';
import { dashboardApi } from '@/lib/dashboard-api';
import { formatDate } from '@/lib/utils';

export default function FirmOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'firm'],
    queryFn: dashboardApi.firm,
  });

  return (
    <PageShell
      title="Firm Overview"
      subtitle="Companies, accountants, and the work in flight across your firm."
      actions={
        <Link href="/firm/companies">
          <Button size="sm">Onboard company</Button>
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
              icon={Building2}
              label="Companies"
              value={String(data.totalCompanies)}
              hint="under management"
            />
            <StatCard
              index={1}
              icon={UserCheck}
              label="Accountants"
              value={String(data.totalAccountants)}
              hint="active"
            />
            <StatCard
              index={2}
              icon={FileText}
              label="Pending review"
              value={String(data.pendingReview)}
              hint={`${data.approvedThisMonth} approved this month`}
            />
            <StatCard
              index={3}
              icon={ClipboardCheck}
              label="Docs this month"
              value={data.documentsThisMonth.toLocaleString('en-IN')}
              hint="processed"
            />
          </>
        )}
      </div>

      {data?.aiMetrics && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            index={4}
            icon={Target}
            label="AI accuracy"
            value={`${data.aiMetrics.aiAccuracyPercent}%`}
            hint="approved without heavy edits (month)"
          />
          <StatCard
            index={5}
            icon={Sparkles}
            label="Low confidence"
            value={String(data.aiMetrics.lowConfidenceDocs)}
            hint="docs below 70% confidence"
          />
          <StatCard
            index={6}
            icon={Zap}
            label="Auto-approve candidates"
            value={String(data.aiMetrics.autoApproveCandidates)}
            hint="≥92% AI confidence"
          />
          <StatCard
            index={7}
            icon={TrendingUp}
            label="Top anomaly vendor"
            value={data.aiMetrics.topAnomalyVendor ?? '—'}
            hint="most flagged patterns"
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent documents</CardTitle>
            <CardDescription>
              Latest activity across all client companies.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading &&
              [...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            {data?.recentDocuments.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No documents yet.
              </p>
            )}
            {data?.recentDocuments.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3"
              >
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {d.originalName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.companyName} · {formatDate(d.createdAt)}
                  </p>
                </div>
                <ConfidencePill confidence={d.confidenceScore} />
                <Badge variant={statusTone(d.status)}>
                  {d.status.replace(/_/g, ' ')}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team performance</CardTitle>
            <CardDescription>
              Assigned companies, pending reviews, and average review time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading &&
              [...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            {(data?.teamPerformance ?? data?.accountantWorkload ?? []).length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No accountants yet.
              </p>
            )}
            {(data?.teamPerformance ?? data?.accountantWorkload ?? []).map((a) => {
              const assigned =
                'assignedCompanies' in a ? a.assignedCompanies : a.assignedCount;
              return (
              <div key={a.accountantId} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{a.name}</p>
                  <span className="text-xs text-muted-foreground">
                    {assigned} cos · {a.pending} pending
                    {'avgReviewHours' in a && a.avgReviewHours != null
                      ? ` · ${a.avgReviewHours}h avg`
                      : ''}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.min(100, (a.pending / Math.max(1, assigned * 5)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
        <CardHeader>
          <Badge className="w-fit">
            <Sparkles className="h-3 w-3" /> AI summary
          </Badge>
          <CardTitle className="mt-2 text-lg leading-snug">
            Your firm processed{' '}
            {data ? data.documentsThisMonth.toLocaleString('en-IN') : '—'} documents this month
          </CardTitle>
          <CardDescription className="leading-relaxed">
            {data
              ? `${data.approvedThisMonth} approved, ${data.rejectedThisMonth} rejected, ${data.pendingReview} still awaiting accountant review.`
              : 'Loading insights…'}
          </CardDescription>
        </CardHeader>
      </Card>
    </PageShell>
  );
}

function statusTone(status: string): 'success' | 'warning' | 'destructive' | 'default' {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED' || status === 'FAILED') return 'destructive';
  if (status === 'UNDER_REVIEW' || status === 'EXTRACTED') return 'warning';
  return 'default';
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
