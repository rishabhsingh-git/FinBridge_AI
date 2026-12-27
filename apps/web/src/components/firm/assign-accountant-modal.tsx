'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { companiesApi } from '@/lib/companies-api';
import { usersApi } from '@/lib/users-api';
import { extractApiError } from '@/lib/api-client';
import type { CompanyDto } from '@fin-bridge/types';

interface AssignAccountantModalProps {
  company: CompanyDto | null;
  onClose: () => void;
}

export function AssignAccountantModal({ company, onClose }: AssignAccountantModalProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);

  const open = Boolean(company);

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['users', 'firm'],
    queryFn: () => usersApi.list(),
    enabled: open,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['company', company?.id],
    queryFn: () => companiesApi.get(company!.id),
    enabled: open,
  });

  const accountants = useMemo(
    () => users?.filter((u) => u.role === 'ACCOUNTANT' && u.status === 'ACTIVE') ?? [],
    [users],
  );
  const assignedIds = new Set(detail?.assignedAccountants?.map((a) => a.id) ?? []);
  const candidates = accountants.filter((a) => !assignedIds.has(a.id));

  const assignMutation = useMutation({
    mutationFn: () =>
      companiesApi.assignAccountant(company!.id, selected!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company', company?.id] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Accountant assigned');
      setSelected(null);
    },
    onError: (err) => {
      toast.error('Assignment failed', { description: extractApiError(err) });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: (accountantId: string) =>
      companiesApi.unassignAccountant(company!.id, accountantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company', company?.id] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Accountant removed');
    },
    onError: (err) => {
      toast.error('Removal failed', { description: extractApiError(err) });
    },
  });

  const close = () => {
    setSelected(null);
    onClose();
  };

  if (!open || !company) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-lg border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-primary" />
              Assign accountants · {company.name}
            </CardTitle>
            <CardDescription>
              Manage which accountants can review documents for this company.
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Currently assigned
            </p>
            {detailLoading ? (
              <p className="text-xs text-muted-foreground">Loading…</p>
            ) : detail?.assignedAccountants?.length ? (
              <div className="space-y-2">
                {detail.assignedAccountants.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{a.name}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={unassignMutation.isPending}
                      onClick={() => unassignMutation.mutate(a.id)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No accountants assigned yet.</p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Add accountant
            </p>
            {usersLoading ? (
              <p className="text-xs text-muted-foreground">Loading…</p>
            ) : candidates.length === 0 ? (
              <p className="rounded-md border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
                No more active accountants available. Invite a new one from the Accountants page.
              </p>
            ) : (
              <div className="space-y-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={selected ?? ''}
                  onChange={(e) => setSelected(e.target.value || null)}
                >
                  <option value="">— Select accountant —</option>
                  {candidates.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.email}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  className="w-full"
                  disabled={!selected || assignMutation.isPending}
                  onClick={() => assignMutation.mutate()}
                >
                  {assignMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Assigning…
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" /> Assign accountant
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {company.status && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Status:{' '}
              <Badge variant={company.status === 'ACTIVE' ? 'success' : 'warning'}>
                {company.status}
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
