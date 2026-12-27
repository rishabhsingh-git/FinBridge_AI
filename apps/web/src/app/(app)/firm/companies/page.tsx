'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Pencil, Plus, Trash2, UserPlus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { CompanyFormPanel } from '@/components/firm/company-form-panel';
import { AssignAccountantModal } from '@/components/firm/assign-accountant-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { companiesApi } from '@/lib/companies-api';
import { extractApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import type { CompanyDto } from '@fin-bridge/types';

export default function FirmCompaniesPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDto | null>(null);
  const [assigning, setAssigning] = useState<CompanyDto | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => companiesApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'firm'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Company deleted permanently');
    },
    onError: (err) => {
      toast.error('Delete failed', { description: extractApiError(err) });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'ARCHIVED' | 'ONBOARDING' }) =>
      companiesApi.update(id, { status }),
    onSuccess: (_d, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'firm'] });
      toast.success(
        vars.status === 'ARCHIVED' ? 'Company archived' : 'Company status updated',
      );
    },
    onError: (err) => {
      toast.error('Update failed', { description: extractApiError(err) });
    },
  });

  return (
    <>
      <PageShell
        title="Companies"
        subtitle="Onboard clients, assign accountants, and manage company lifecycle."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Onboard company
          </Button>
        }
      >
        <div className="overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Company</th>
                <th className="px-4 py-3 text-left font-medium">Industry</th>
                <th className="px-4 py-3 text-left font-medium">GSTIN</th>
                <th className="px-4 py-3 text-left font-medium">Accountants</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Onboarded</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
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
                    <Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-muted-foreground">No client companies yet.</p>
                    <Button
                      className="mt-3"
                      size="sm"
                      onClick={() => {
                        setEditing(null);
                        setFormOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" /> Onboard your first company
                    </Button>
                  </td>
                </tr>
              )}
              {data?.map((c) => (
                <tr key={c.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{c.name}</p>
                    {c.legalName && (
                      <p className="text-xs text-muted-foreground">{c.legalName}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.industry ?? '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{c.gstin ?? '—'}</td>
                  <td className="px-4 py-3">
                    {c.assignedAccountants?.length ? (
                      <div
                        className="flex items-center gap-1 text-xs"
                        title={c.assignedAccountants.map((a) => a.name).join(', ')}
                      >
                        <UsersRound className="h-3 w-3 text-muted-foreground" />
                        <span className="max-w-[140px] truncate">
                          {c.assignedAccountants.map((a) => a.name).join(', ')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        c.status === 'ACTIVE'
                          ? 'success'
                          : c.status === 'ARCHIVED'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(c.createdAt)}</td>
                  <td className="min-w-[300px] px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAssigning(c)}
                        title="Assign accountants"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(c);
                          setFormOpen(true);
                        }}
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {c.status === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: c.id, status: 'ARCHIVED' })
                          }
                        >
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: c.id, status: 'ACTIVE' })
                          }
                        >
                          Reactivate
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={deleteMutation.isPending}
                        className="gap-1"
                        onClick={() => {
                          const msg = `Delete "${c.name}" permanently?\n\nThis removes all documents, transactions, assignments, company users, and MIS data. This cannot be undone.`;
                          if (window.confirm(msg)) {
                            deleteMutation.mutate(c.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageShell>

      <CompanyFormPanel
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        initial={editing}
      />
      <AssignAccountantModal
        company={assigning}
        onClose={() => {
          setAssigning(null);
          void queryClient.invalidateQueries({ queryKey: ['companies'] });
        }}
      />
    </>
  );
}
