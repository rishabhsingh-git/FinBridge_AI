'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Inbox,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { StatCard } from '@/components/app/stat-card';
import { ReviewPageActions } from '@/components/review/review-page-actions';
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

function confidenceTone(c: number): { variant: 'success' | 'warning' | 'destructive'; label: string } {
  if (c >= 0.9) return { variant: 'success', label: 'High' };
  if (c >= 0.75) return { variant: 'warning', label: 'Review' };
  return { variant: 'destructive', label: 'Low' };
}

export default function ReviewQueuePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const companyId = searchParams.get('companyId') ?? undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'accountant', companyId ?? 'all'],
    queryFn: () => dashboardApi.accountant(companyId),
  });

  return (
    <PageShell
      title="Review Queue"
      subtitle="AI-extracted invoices waiting for your approval."
      actions={<ReviewPageActions />}
    >
      <ReviewQueueBody data={data} isLoading={isLoading} router={router} />
    </PageShell>
  );
}

function ReviewQueueBody({
  data,
  isLoading,
  router,
}: {
  data: Awaited<ReturnType<typeof dashboardApi.accountant>> | undefined;
  isLoading: boolean;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading || !data ? (
          <>
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
            <StatSkeleton />
          </>
        ) : (
          <>
            <StatCard
              index={0}
              icon={Inbox}
              label="Pending review"
              value={String(data.pendingReview)}
              hint={`${data.assignedCompanies} companies assigned`}
            />
            <StatCard
              index={1}
              icon={Sparkles}
              label="Avg confidence"
              value={`${Math.round((data.averageConfidence ?? 0) * 100)}%`}
              hint="across the queue"
            />
            <StatCard
              index={2}
              icon={ShieldAlert}
              label="High-anomaly items"
              value={String(data.highAnomalyCount)}
              hint="flagged by AI"
            />
            <StatCard
              index={3}
              icon={CheckCircle2}
              label="Reviewed this week"
              value={String(data.reviewedThisWeek)}
              hint={`${data.reviewedToday} today`}
            />
          </>
        )}
      </div>

      {data && data.companies.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Assigned companies</CardTitle>
              <CardDescription>Workload across your client portfolio.</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/review/companies">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.companies.map((c, i) => (
              <motion.button
                key={c.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.04 }}
                onClick={() => router.push(`/review/companies/${c.id}`)}
                className="rounded-lg border border-border/60 bg-card/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-card/80"
              >
                <p className="truncate text-sm font-medium text-foreground">{c.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.pendingReview > 0
                    ? `${c.pendingReview} pending review`
                    : 'Queue cleared'}
                  {c.highAnomalyCount > 0 && ` · ${c.highAnomalyCount} high risk`}
                </p>
                {c.pendingReview > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Avg confidence {Math.round(c.avgConfidence * 100)}%
                  </p>
                )}
              </motion.button>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Top of queue</CardTitle>
            <CardDescription>
              Sorted by AI confidence — start with the ones the model is unsure about.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading &&
              [...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}

            {data?.queue.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-2 py-10">
                <CheckCircle2 className="h-8 w-8 text-success" />
                <p className="text-sm font-medium">Queue cleared</p>
                <p className="text-xs text-muted-foreground">
                  Nothing to review right now. Nice work.
                </p>
              </div>
            )}

            {data?.queue.map((row, i) => {
              const tone = confidenceTone(row.aiConfidence);
              return (
                <motion.button
                  key={row.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.04 }}
                  onClick={() => router.push(`/review/${row.documentId}`)}
                  className="group flex w-full items-center gap-4 rounded-lg border border-border/60 bg-card/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-card/80"
                >
                  <div className="rounded-lg bg-primary/10 p-2 text-primary">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {row.vendor ?? 'Unknown vendor'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.companyName} · {formatDate(row.createdAt)}
                    </p>
                  </div>
                  <QueueRowMeta row={row} tone={tone} />
                </motion.button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent approvals</CardTitle>
            <CardDescription>The transactions you cleared most recently.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading &&
              [...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}

            {data?.recentApprovals.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No recent approvals.
              </p>
            )}

            {data?.recentApprovals.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => router.push(`/review/${row.documentId}`)}
                className="flex w-full items-center gap-3 rounded-lg border border-border/60 bg-card/40 px-3 py-2 text-left transition-colors hover:bg-card/70"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {row.vendor ?? 'Unknown'}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    <Building2 className="mr-0.5 inline h-2.5 w-2.5" />
                    {row.companyName}
                  </p>
                </div>
                <span className="text-xs font-medium tabular-nums">
                  ₹{Number(row.totalAmount).toLocaleString('en-IN')}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function QueueRowMeta({
  row,
  tone,
}: {
  row: { totalAmount: string; anomalyCount: number; aiConfidence: number };
  tone: { variant: 'success' | 'warning' | 'destructive'; label: string };
}) {
  return (
    <>
      <div className="hidden text-right md:block">
        <p className="text-sm font-semibold text-foreground">
          ₹{Number(row.totalAmount).toLocaleString('en-IN')}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</p>
      </div>
      <div className="flex items-center gap-3">
        {row.anomalyCount > 0 && (
          <Badge variant="warning" className="gap-1">
            <ShieldAlert className="h-3 w-3" />
            {row.anomalyCount}
          </Badge>
        )}
        <ConfidencePill confidence={row.aiConfidence} />
        <Badge variant={tone.variant}>{tone.label}</Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-50 group-hover:opacity-100" />
      </div>
    </>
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
