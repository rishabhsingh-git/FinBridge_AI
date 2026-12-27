'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { FileText, Inbox, ListChecks, FileSpreadsheet } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { StatCard } from '@/components/app/stat-card';
import { companiesApi } from '@/lib/companies-api';
import { dashboardApi } from '@/lib/dashboard-api';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'queue', label: 'Review queue', href: (id: string) => `/review?companyId=${id}`, icon: Inbox },
  { key: 'documents', label: 'Documents', href: (id: string) => `/review/documents?companyId=${id}`, icon: FileText },
  { key: 'transactions', label: 'Transactions', href: (id: string) => `/review/transactions?companyId=${id}`, icon: ListChecks },
  { key: 'reports', label: 'Reports', href: (id: string) => `/review/reports?companyId=${id}`, icon: FileSpreadsheet },
] as const;

export default function CompanyWorkspacePage() {
  const params = useParams();
  const companyId = params.id as string;

  const { data: company } = useQuery({
    queryKey: ['companies', companyId],
    queryFn: () => companiesApi.get(companyId),
  });

  const { data: dash, isLoading } = useQuery({
    queryKey: ['dashboard', 'accountant', companyId],
    queryFn: () => dashboardApi.accountant(companyId),
  });

  const summary = dash?.companies.find((c) => c.id === companyId);

  return (
    <PageShell
      title={company?.name ?? 'Company'}
      subtitle="Company workspace — documents, transactions, and reviews for this client."
    >
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          index={0}
          icon={Inbox}
          label="Pending review"
          value={isLoading ? '—' : String(summary?.pendingReview ?? dash?.pendingReview ?? 0)}
        />
        <StatCard
          index={1}
          icon={FileText}
          label="High risk"
          value={isLoading ? '—' : String(summary?.highAnomalyCount ?? 0)}
        />
        <StatCard
          index={2}
          icon={ListChecks}
          label="Avg confidence"
          value={
            isLoading || !summary?.pendingReview
              ? '—'
              : `${Math.round((summary?.avgConfidence ?? 0) * 100)}%`
          }
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.key}
              href={t.href(companyId)}
              className={cn(
                'group rounded-lg border border-border/60 bg-card/40 p-4 transition-colors hover:border-primary/40 hover:bg-card/80',
              )}
            >
              <Icon className="mb-2 h-5 w-5 text-primary" />
              <p className="text-sm font-medium text-foreground">{t.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">Open scoped view</p>
            </Link>
          );
        })}
      </div>
    </PageShell>
  );
}
