'use client';

import { useQuery } from '@tanstack/react-query';
import { PageShell } from '@/components/app/page-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AuditTimeline } from '@/components/audit/audit-timeline';
import { auditApi } from '@/lib/audit-api';

export default function PlatformAuditPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', 'platform'],
    queryFn: () => auditApi.list({ limit: 100 }),
  });

  return (
    <PageShell
      title="Audit log"
      subtitle="Every actor, action, and entity touched across the platform."
    >
      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : (
            <AuditTimeline rows={data ?? []} />
          )}
        </CardContent>
      </Card>
    </PageShell>
  );
}
