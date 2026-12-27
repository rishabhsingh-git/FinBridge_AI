'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Plus, UserCheck, UserX, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { InviteAccountantPanel } from '@/components/firm/invite-accountant-panel';
import { AccountantCompaniesModal } from '@/components/firm/accountant-companies-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/lib/auth-store';
import { usersApi, type UserListItem } from '@/lib/users-api';
import { extractApiError } from '@/lib/api-client';
import { ROLES } from '@fin-bridge/types';

export default function FirmTeamPage() {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [managing, setManaging] = useState<UserListItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users', 'firm'],
    queryFn: () => usersApi.list(),
  });

  const accountants = data?.filter((u) => u.role === ROLES.ACCOUNTANT);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      usersApi.update(id, { status }),
    onSuccess: (_d, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['users', 'firm'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'firm'] });
      toast.success(vars.status === 'SUSPENDED' ? 'Account suspended' : 'Account reactivated');
    },
    onError: (err) => {
      toast.error('Update failed', { description: extractApiError(err) });
    },
  });

  return (
    <>
      <PageShell
        title="Accountants"
        subtitle="Your review team. Add accountants and assign them to client companies."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <Plus className="h-4 w-4" /> Add accountant
          </Button>
        }
      >
        <div className="overflow-hidden rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Email</th>
                <th className="px-4 py-3 text-left font-medium">Role</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Last login</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="p-4">
                    <Skeleton className="h-8 w-full" />
                  </td>
                </tr>
              )}
              {!isLoading && accountants?.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-muted-foreground">No accountants yet.</p>
                    <Button className="mt-3" size="sm" onClick={() => setInviteOpen(true)}>
                      <Plus className="h-4 w-4" /> Add your first accountant
                    </Button>
                  </td>
                </tr>
              )}
              {accountants?.map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{u.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{u.role.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          u.status === 'ACTIVE'
                            ? 'success'
                            : u.status === 'SUSPENDED'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {u.lastLoginAt
                        ? new Date(u.lastLoginAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        {u.role === ROLES.ACCOUNTANT && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setManaging(u)}
                            title="Manage companies"
                          >
                            <Briefcase className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {!self && u.status === 'ACTIVE' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: u.id, status: 'SUSPENDED' })
                            }
                          >
                            <UserX className="h-3.5 w-3.5" /> Suspend
                          </Button>
                        )}
                        {!self && u.status !== 'ACTIVE' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: u.id, status: 'ACTIVE' })
                            }
                          >
                            <UserCheck className="h-3.5 w-3.5" /> Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PageShell>

      <InviteAccountantPanel open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <AccountantCompaniesModal accountant={managing} onClose={() => setManaging(null)} />
    </>
  );
}
