'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarRange, Download, FileSignature, Loader2, Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { extractApiError } from '@/lib/api-client';
import { PageShell } from '@/components/app/page-shell';
import { CreateAgreementPanel } from '@/components/platform/create-agreement-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { agreementsApi } from '@/lib/agreements-api';
import { formatDate } from '@/lib/utils';
import type { AgreementDto, AgreementStatus } from '@fin-bridge/types';

const STATUS_VARIANT: Record<
  AgreementStatus,
  'default' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  DRAFT: 'outline',
  AWAITING_EXTRACTION: 'warning',
  EXTRACTING: 'warning',
  VERIFIED: 'success',
  PROVISIONED: 'success',
  FAILED: 'destructive',
};

export default function PlatformAgreementsPage() {
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['agreements'],
    queryFn: () => agreementsApi.list({}),
  });

  return (
    <>
      <PageShell
        title="Subscription agreements"
        subtitle="Generate, AI-verify, and auto-provision firm tenants from signed agreements."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New agreement
          </Button>
        }
      >
        <FeatureCard />

        <div className="mt-6 overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Firm</th>
                <th className="px-4 py-3 text-left font-medium">Plan</th>
                <th className="px-4 py-3 text-left font-medium">Admin contact</th>
                <th className="px-4 py-3 text-left font-medium">Term</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Created</th>
                <th className="px-4 py-3 text-right font-medium">Document</th>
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
              {!isLoading && data?.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <FileSignature className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-muted-foreground">No agreements yet.</p>
                    <Button className="mt-3" size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="h-4 w-4" /> Create first agreement
                    </Button>
                  </td>
                </tr>
              )}
              {data?.map((a) => (
                <AgreementRow key={a.id} agreement={a} />
              ))}
            </tbody>
          </table>
        </div>
      </PageShell>

      <CreateAgreementPanel open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}

function FeatureCard() {
  return (
    <div className="grid gap-4 rounded-xl border border-border/60 bg-gradient-to-br from-primary/5 via-background to-background p-5 sm:grid-cols-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <FileSignature className="h-4 w-4" />
          <p className="text-xs font-medium uppercase tracking-wider">Generate</p>
        </div>
        <p className="text-sm">A styled 1-month subscription agreement PDF with typed signature.</p>
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <CalendarRange className="h-4 w-4" />
          <p className="text-xs font-medium uppercase tracking-wider">1-month term</p>
        </div>
        <p className="text-sm">
          Each agreement is valid for 30 days. Subscriptions strictly expire on the end date.
        </p>
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <ShieldCheck className="h-4 w-4" />
          <p className="text-xs font-medium uppercase tracking-wider">Next: Create Firm</p>
        </div>
        <p className="text-sm">
          The platform admin uploads this PDF in Create Firm; AI extracts the plan automatically.
        </p>
      </div>
    </div>
  );
}

function AgreementRow({ agreement: a }: { agreement: AgreementDto }) {
  const downloadMutation = useMutation({
    mutationFn: () => agreementsApi.download(a.id),
    onError: (err) => {
      toast.error('Download failed', { description: extractApiError(err) });
    },
  });
  const hasPdf = Boolean(a.agreementPdfKey || a.signedPdfKey);
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-3">
        <p className="font-medium text-foreground">{a.firmName}</p>
        {a.gstNumber && (
          <p className="text-xs text-muted-foreground">{a.gstNumber}</p>
        )}
      </td>
      <td className="px-4 py-3">
        <Badge variant="outline">{a.plan}</Badge>
      </td>
      <td className="px-4 py-3">
        <p>{a.primaryAdminName}</p>
        <p className="text-xs text-muted-foreground">{a.primaryAdminEmail}</p>
      </td>
      <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
        {formatDate(a.startDate)} → {formatDate(a.endDate)}
      </td>
      <td className="px-4 py-3">
        <Badge variant={STATUS_VARIANT[a.status]}>{a.status}</Badge>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{formatDate(a.createdAt)}</td>
      <td className="px-4 py-3">
        <div className="flex justify-end">
          {hasPdf ? (
            <button
              type="button"
              title="Download agreement PDF"
              disabled={downloadMutation.isPending}
              onClick={() => downloadMutation.mutate()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10 disabled:cursor-wait disabled:opacity-60"
            >
              {downloadMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{downloadMutation.isPending ? 'Downloading…' : 'Download'}</span>
            </button>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      </td>
    </tr>
  );
}
