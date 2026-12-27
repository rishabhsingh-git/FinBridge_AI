'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { ReviewPageActions } from '@/components/review/review-page-actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ReportCard } from '@/components/reports/report-card';
import { reportsApi } from '@/lib/reports-api';
import { extractApiError } from '@/lib/api-client';

export default function AccountantReportsPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const companyId = searchParams.get('companyId') ?? undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['reports', companyId ?? 'all'],
    queryFn: () => reportsApi.list(companyId),
  });

  const submit = useMutation({
    mutationFn: (id: string) => reportsApi.submitForPublication(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Submitted to Firm Admin for publication');
    },
    onError: (err) => toast.error('Submit failed', { description: extractApiError(err) }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => reportsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Draft deleted');
    },
    onError: (err) => toast.error('Delete failed', { description: extractApiError(err) }),
  });

  const drafts = data?.filter((r) => r.status === 'DRAFT') ?? [];
  const awaitingPublication = data?.filter((r) => r.status === 'AWAITING_PUBLICATION') ?? [];
  const published = data?.filter((r) => r.status === 'PUBLISHED') ?? [];

  return (
    <PageShell
      title="MIS reports"
      subtitle="Create, edit, and publish monthly reports for your assigned companies."
      actions={
        <div className="flex items-center gap-2">
          <ReviewPageActions />
          <Link href={companyId ? `/review/reports/new?companyId=${companyId}` : '/review/reports/new'}>
            <Button size="sm" className="gap-2">
              <Plus className="h-4 w-4" /> New report
            </Button>
          </Link>
        </div>
      }
    >
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {!isLoading && data?.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <FileSpreadsheet className="h-12 w-12 text-muted-foreground/60" />
            <div>
              <p className="text-sm font-medium">No reports yet</p>
              <p className="text-xs text-muted-foreground">
                {companyId
                  ? 'Draft a MIS report for this company.'
                  : 'Draft your first MIS report from the New report button.'}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {drafts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Drafts</h2>
          {drafts.map((r, i) => (
            <ReportCard
              key={r.id}
              report={r}
              index={i}
              showCompany
              onSubmitForPublication={() => submit.mutate(r.id)}
              submitting={submit.isPending && submit.variables === r.id}
              onDelete={() => remove.mutate(r.id)}
              deleting={remove.isPending && remove.variables === r.id}
            />
          ))}
        </section>
      )}

      {awaitingPublication.length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Awaiting Firm Admin publication
          </h2>
          {awaitingPublication.map((r, i) => (
            <ReportCard key={r.id} report={r} index={i} showCompany />
          ))}
        </section>
      )}

      {published.length > 0 && (
        <section className="mt-6 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Published</h2>
          {published.map((r, i) => (
            <ReportCard key={r.id} report={r} index={i} showCompany />
          ))}
        </section>
      )}
    </PageShell>
  );
}
