'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { CreateFirmPanel } from '@/components/platform/create-firm-panel';
import { AiUsageDonut } from '@/components/platform/ai-usage-donut';
import { AiUsageModal } from '@/components/platform/ai-usage-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { tenantsApi } from '@/lib/tenants-api';
import { extractApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import type { TenantDto, TenantStatus } from '@fin-bridge/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function PlatformFirmsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [usageTenant, setUsageTenant] = useState<TenantDto | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsApi.list,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TenantStatus }) =>
      tenantsApi.update(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'platform'] });
      toast.success('Firm status updated');
    },
    onError: (err) => {
      toast.error('Update failed', { description: extractApiError(err) });
    },
  });

  return (
    <>
      <PageShell
        title="Accounting firms"
        subtitle="Create firms, assign firm admins, and manage lifecycle."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create firm
          </Button>
        }
      >
        <div className="overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Firm</th>
                <th className="px-4 py-3 text-left font-medium">Plan</th>
                <th className="px-4 py-3 text-left font-medium">Companies</th>
                <th className="px-4 py-3 text-left font-medium">Users</th>
                <th className="px-4 py-3 text-left font-medium">Invoices (mo)</th>
                <th className="px-4 py-3 text-left font-medium">AI usage (mo)</th>
                <th className="px-4 py-3 text-left font-medium">Storage</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Joined</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading && (
                <tr>
                  <td colSpan={10} className="p-4">
                    <Skeleton className="h-8 w-full" />
                  </td>
                </tr>
              )}
              {!isLoading && data?.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center">
                    <Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-muted-foreground">No firms yet.</p>
                    <Button className="mt-3" size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="h-4 w-4" /> Create your first firm
                    </Button>
                  </td>
                </tr>
              )}
              {data?.map((t) => (
                <FirmRow
                  key={t.id}
                  tenant={t}
                  busy={statusMutation.isPending}
                  onActivate={() =>
                    statusMutation.mutate({ id: t.id, status: 'ACTIVE' })
                  }
                  onSuspend={() =>
                    statusMutation.mutate({ id: t.id, status: 'SUSPENDED' })
                  }
                  onTrial={() => statusMutation.mutate({ id: t.id, status: 'TRIAL' })}
                  onOpenUsage={() => setUsageTenant(t)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </PageShell>

      <CreateFirmPanel open={createOpen} onClose={() => setCreateOpen(false)} />
      <AiUsageModal tenant={usageTenant} onClose={() => setUsageTenant(null)} />
    </>
  );
}

function FirmRow({
  tenant: t,
  busy,
  onActivate,
  onSuspend,
  onTrial,
  onOpenUsage,
}: {
  tenant: TenantDto;
  busy: boolean;
  onActivate: () => void;
  onSuspend: () => void;
  onTrial: () => void;
  onOpenUsage: () => void;
}) {
  const m = t.metrics;
  const storageLimit = m?.storageLimitGb ?? 0;
  const storageUsed = m?.storageBytes ?? 0;
  const usage = m?.aiUsage;

  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-3">
        <p className="font-medium text-foreground">{t.name}</p>
        <p className="text-xs text-muted-foreground">{t.slug}</p>
      </td>
      <td className="px-4 py-3">
        <Badge variant="outline">{t.plan}</Badge>
      </td>
      <td className="px-4 py-3">{m?.companyCount ?? '—'}</td>
      <td className="px-4 py-3">{m?.userCount ?? '—'}</td>
      <td className="px-4 py-3">
        {m?.invoicesProcessed ?? 0}
        {m?.invoiceLimit != null && m.invoiceLimit > 0 && (
          <span className="text-muted-foreground"> / {m.invoiceLimit}</span>
        )}
        {m?.invoiceLimit === -1 && (
          <span className="text-muted-foreground"> / ∞</span>
        )}
      </td>
      <td className="px-4 py-3">
        <AiUsageDonut
          thisMonth={usage?.thisMonth ?? 0}
          total={usage?.total ?? m?.aiExtractions ?? 0}
          limit={usage?.limit ?? m?.invoiceLimit ?? 0}
          onClick={onOpenUsage}
        />
      </td>
      <td className="px-4 py-3 text-xs">
        {formatBytes(storageUsed)}
        {storageLimit > 0 && (
          <span className="text-muted-foreground"> / {storageLimit} GB</span>
        )}
      </td>
      <td className="px-4 py-3">
        <Badge
          variant={
            t.status === 'ACTIVE' ? 'success' : t.status === 'SUSPENDED' ? 'destructive' : 'warning'
          }
        >
          {t.status}
        </Badge>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{formatDate(t.createdAt)}</td>
      <td className="px-4 py-3 text-right">
        <div className="flex justify-end gap-1">
          {t.status !== 'ACTIVE' && (
            <Button size="sm" variant="outline" disabled={busy} onClick={onActivate}>
              Activate
            </Button>
          )}
          {t.status !== 'SUSPENDED' && (
            <Button size="sm" variant="outline" disabled={busy} onClick={onSuspend}>
              Suspend
            </Button>
          )}
          {t.status !== 'TRIAL' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={onTrial}>
              Trial
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
