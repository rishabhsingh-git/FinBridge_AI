'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usersApi, type UserListItem } from '@/lib/users-api';
import { companiesApi } from '@/lib/companies-api';
import { extractApiError } from '@/lib/api-client';

interface AccountantCompaniesModalProps {
  accountant: UserListItem | null;
  onClose: () => void;
}

export function AccountantCompaniesModal({ accountant, onClose }: AccountantCompaniesModalProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);

  const open = Boolean(accountant);

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
    enabled: open,
  });

  const { data: assignments, isLoading } = useQuery({
    queryKey: ['user-assignments', accountant?.id],
    queryFn: () => usersApi.assignments(accountant!.id),
    enabled: open,
  });

  const assignedIds = new Set(assignments?.map((a) => a.companyId) ?? []);
  const candidates = companies?.filter((c) => c.status === 'ACTIVE' && !assignedIds.has(c.id)) ?? [];

  const addMutation = useMutation({
    mutationFn: () => usersApi.addAssignment(accountant!.id, selected!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['user-assignments', accountant?.id] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company assigned');
      setSelected(null);
    },
    onError: (err) => {
      toast.error('Assignment failed', { description: extractApiError(err) });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (companyId: string) => usersApi.removeAssignment(accountant!.id, companyId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['user-assignments', accountant?.id] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company unassigned');
    },
    onError: (err) => {
      toast.error('Removal failed', { description: extractApiError(err) });
    },
  });

  if (!open || !accountant) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-lg border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-primary" />
              {accountant.name}'s companies
            </CardTitle>
            <CardDescription>
              Manage which client companies this accountant reviews.
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Currently assigned
            </p>
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading…</p>
            ) : assignments?.length ? (
              <div className="space-y-2">
                {assignments.map((a) => (
                  <div
                    key={a.companyId}
                    className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{a.companyName}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={removeMutation.isPending}
                      onClick={() => removeMutation.mutate(a.companyId)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No companies assigned yet.</p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Add company
            </p>
            {candidates.length === 0 ? (
              <p className="rounded-md border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
                No more companies available — every active company is already assigned.
              </p>
            ) : (
              <div className="space-y-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={selected ?? ''}
                  onChange={(e) => setSelected(e.target.value || null)}
                >
                  <option value="">— Select company —</option>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  className="w-full"
                  disabled={!selected || addMutation.isPending}
                  onClick={() => addMutation.mutate()}
                >
                  {addMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Assigning…
                    </>
                  ) : (
                    'Assign company'
                  )}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
