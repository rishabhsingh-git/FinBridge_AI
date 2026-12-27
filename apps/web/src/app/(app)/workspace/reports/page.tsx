'use client';

import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ReportCard } from '@/components/reports/report-card';
import { reportsApi } from '@/lib/reports-api';

export default function CompanyReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'mine'],
    queryFn: () => reportsApi.list(),
  });

  return (
    <PageShell
      title="MIS reports"
      subtitle="Monthly financial reports prepared by your accountant."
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
                Your accountant will publish MIS reports here once available.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      <div className="space-y-4">
        {data
          ?.filter((r) => r.status === 'PUBLISHED')
          .map((r, i) => <ReportCard key={r.id} report={r} index={i} />)}
      </div>
    </PageShell>
  );
}
