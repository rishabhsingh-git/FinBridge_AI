'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, Loader2, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { reportsApi } from '@/lib/reports-api';
import { companiesApi } from '@/lib/companies-api';
import { extractApiError } from '@/lib/api-client';
import type { MISReportDto } from '@fin-bridge/types';

const STATUS_VARIANT: Record<
  MISReportDto['status'],
  'default' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  DRAFT: 'default',
  AWAITING_PUBLICATION: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'outline',
};

function currentPeriod(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function FirmReportsPage() {
  const queryClient = useQueryClient();
  const [aiCompanyId, setAiCompanyId] = useState<string>('');
  const [aiPeriod, setAiPeriod] = useState<string>(currentPeriod());

  const { data: reports, isLoading: reportsLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: () => reportsApi.list(),
  });

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => reportsApi.publish(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('MIS published to client');
    },
    onError: (err) =>
      toast.error('Publish failed', { description: extractApiError(err) }),
  });

  const aiDraftMutation = useMutation({
    mutationFn: () =>
      reportsApi.aiDraft({ companyId: aiCompanyId, period: aiPeriod }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('AI MIS draft generated', {
        description: `${r.title} — ${r.highlights?.bullets?.length ?? 0} insights`,
      });
    },
    onError: (err) =>
      toast.error('AI draft failed', { description: extractApiError(err) }),
  });

  const awaitingPublication = useMemo(
    () =>
      (reports ?? [])
        .filter((r) => r.status === 'AWAITING_PUBLICATION')
        .sort((a, b) => b.period.localeCompare(a.period)),
    [reports],
  );

  const drafts = useMemo(
    () =>
      (reports ?? [])
        .filter((r) => r.status === 'DRAFT')
        .sort((a, b) => b.period.localeCompare(a.period)),
    [reports],
  );

  const rows = useMemo(() => {
    if (!companies) return [];
    const byCompany = new Map<string, MISReportDto>();
    for (const r of reports ?? []) {
      const existing = byCompany.get(r.companyId);
      if (!existing || r.period > existing.period) {
        byCompany.set(r.companyId, r);
      }
    }

    return companies.map((c) => {
      const latest = byCompany.get(c.id);
      const assignedNames =
        c.assignedAccountants?.map((a) => a.name).join(', ') || null;
      return {
        companyId: c.id,
        companyName: c.name,
        lastReport: latest ? `${latest.title} (${latest.period})` : '—',
        status: latest?.status ?? null,
        accountantName: assignedNames ?? latest?.accountantName ?? '—',
        publishedAt: latest?.publishedAt,
        downloadUrl: latest?.downloadUrl,
      };
    });
  }, [companies, reports]);

  const isLoading = reportsLoading;

  return (
    <PageShell
      title="MIS governance"
      subtitle="AI drafts MIS from approved transactions. Accountants refine. You publish to client companies."
    >
      {/* AI Draft Generator */}
      <div className="mb-6 overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-r from-primary/5 via-primary/10 to-transparent p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-primary/15 p-2">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">AI MIS Drafter</h2>
              <p className="text-xs text-muted-foreground">
                Auto-generate a draft from approved transactions
              </p>
            </div>
          </div>
          <div className="flex-1" />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={aiCompanyId}
              onChange={(e) => setAiCompanyId(e.target.value)}
              className="h-9 rounded-md border border-border/60 bg-background px-2 text-sm"
            >
              <option value="">Select company…</option>
              {(companies ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={aiPeriod}
              onChange={(e) => setAiPeriod(e.target.value)}
              className="h-9 rounded-md border border-border/60 bg-background px-2 text-sm"
            />
            <Button
              size="sm"
              disabled={!aiCompanyId || !aiPeriod || aiDraftMutation.isPending}
              onClick={() => aiDraftMutation.mutate()}
              className="gap-1"
            >
              {aiDraftMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate AI Draft
            </Button>
          </div>
        </div>
      </div>

      {awaitingPublication.length > 0 && (
        <div className="mb-8 overflow-hidden rounded-lg border border-warning/40 bg-warning/5">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
            <h2 className="text-sm font-semibold">
              Awaiting your publication ({awaitingPublication.length})
            </h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Company</th>
                <th className="px-4 py-3 text-left font-medium">Report</th>
                <th className="px-4 py-3 text-left font-medium">Prepared by</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {awaitingPublication.map((r) => (
                <tr key={r.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{r.companyName ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.title} · {r.period}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.accountantName ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {r.downloadUrl && (
                        <a
                          href={r.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border/60 px-2 text-xs hover:bg-accent"
                        >
                          <Download className="h-3.5 w-3.5" /> Preview
                        </a>
                      )}
                      <Button
                        size="sm"
                        disabled={publishMutation.isPending}
                        onClick={() => publishMutation.mutate(r.id)}
                        className="gap-1"
                      >
                        <Send className="h-3.5 w-3.5" /> Publish to client
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {drafts.length > 0 && (
        <div className="mb-8 overflow-hidden rounded-lg border border-border/60">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
            <h2 className="text-sm font-semibold">
              Drafts in progress ({drafts.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Accountants are still refining these — they will submit for publication when ready.
            </p>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Company</th>
                <th className="px-4 py-3 text-left font-medium">Report</th>
                <th className="px-4 py-3 text-left font-medium">Prepared by</th>
                <th className="px-4 py-3 text-left font-medium">AI insights</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {drafts.map((r) => (
                <tr key={r.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{r.companyName ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.title} · {r.period}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.accountantName ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {r.highlights?.bullets?.length ?? 0} bullets ·{' '}
                    {r.highlights?.aiModel ?? 'manual'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border/60">
        <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
          <h2 className="text-sm font-semibold">Overview by company</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Company</th>
              <th className="px-4 py-3 text-left font-medium">Last MIS</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Assigned accountant</th>
              <th className="px-4 py-3 text-right font-medium">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {isLoading && (
              <tr>
                <td colSpan={5} className="p-4">
                  <Skeleton className="h-8 w-full" />
                </td>
              </tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center">
                  <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-muted-foreground">No client companies yet.</p>
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.companyId} className="hover:bg-muted/20">
                <td className="px-4 py-3 font-medium">{row.companyName}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.lastReport}</td>
                <td className="px-4 py-3">
                  {row.status ? (
                    <Badge variant={STATUS_VARIANT[row.status]}>{row.status}</Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">No report</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{row.accountantName}</td>
                <td className="px-4 py-3 text-right">
                  {row.downloadUrl && row.status === 'PUBLISHED' ? (
                    <a
                      href={row.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-accent"
                      title="Download published PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
