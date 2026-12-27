'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Copy, Loader2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usersApi, type UserListItem } from '@/lib/users-api';
import { companiesApi } from '@/lib/companies-api';
import { extractApiError } from '@/lib/api-client';

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Min 6 characters'),
  companyId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

interface InviteAccountantPanelProps {
  open: boolean;
  onClose: () => void;
}

function randomPassword(): string {
  const chars =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  return Array.from(
    { length: 12 },
    () => chars[Math.floor(Math.random() * chars.length)],
  ).join('');
}

export function InviteAccountantPanel({ open, onClose }: InviteAccountantPanelProps) {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<{
    user: UserListItem;
    tempPassword: string;
    assignedCompanyName?: string;
  } | null>(null);

  const { data: companies, isLoading: companiesLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: randomPassword(), companyId: '' },
  });

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const newUser = await usersApi.invite({
        name: values.name,
        email: values.email,
        password: values.password,
        role: 'ACCOUNTANT',
      });

      let assignedCompanyName: string | undefined;
      if (values.companyId) {
        try {
          await usersApi.addAssignment(newUser.id, values.companyId);
          assignedCompanyName = companies?.find((c) => c.id === values.companyId)?.name;
        } catch (err) {
          // The user was created successfully even if assignment failed —
          // surface as a warning rather than failing the whole flow.
          toast.warning('Accountant created but assignment failed', {
            description: extractApiError(err),
          });
        }
      }

      return { user: newUser, tempPassword: values.password, assignedCompanyName };
    },
    onSuccess: (data) => {
      setResult(data);
      void queryClient.invalidateQueries({ queryKey: ['users', 'firm'] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      void queryClient.invalidateQueries({ queryKey: ['user-assignments', data.user.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'firm'] });
      toast.success('Accountant added', { description: data.user.email });
    },
    onError: (err) => {
      toast.error('Could not add accountant', { description: extractApiError(err) });
    },
  });

  const close = () => {
    reset({ password: randomPassword(), companyId: '' });
    setResult(null);
    onClose();
  };

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  if (!open) return null;

  const activeCompanies = companies?.filter((c) => c.status === 'ACTIVE') ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-lg border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-primary" />
              {result ? 'Accountant added' : 'Add accountant'}
            </CardTitle>
            <CardDescription>
              {result
                ? 'Share the credentials with the new accountant.'
                : 'Creates an Accountant user under your firm and optionally assigns them to a client company.'}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {result ? (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="font-medium text-success">{result.user.name}</p>
                <p className="text-xs text-success/80">{result.user.email}</p>
                {result.assignedCompanyName && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-success/80">
                    <Building2 className="h-3 w-3" />
                    Assigned to {result.assignedCompanyName}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Temporary password</Label>
                <div className="flex gap-2">
                  <Input readOnly value={result.tempPassword} className="font-mono text-xs" />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void copy(result.tempPassword, 'Password')}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <Button className="w-full" onClick={close}>
                Done
              </Button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
              <Field label="Full name" error={errors.name?.message}>
                <Input {...register('name')} />
              </Field>
              <Field label="Work email" error={errors.email?.message}>
                <Input type="email" {...register('email')} />
              </Field>

              <Field label="Role">
                <div className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">
                  <Badge variant="outline" className="text-xs">
                    Accountant
                  </Badge>
                  <span className="ml-2 text-xs text-muted-foreground">
                    Firm admins can be added by Platform Admin.
                  </span>
                </div>
              </Field>

              <Field label="Assign to company (optional)">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  {...register('companyId')}
                  disabled={companiesLoading}
                >
                  <option value="">— No company (assign later) —</option>
                  {activeCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {activeCompanies.length === 0 && !companiesLoading && (
                  <p className="text-xs text-muted-foreground">
                    No active companies yet. You can assign later from the row actions.
                  </p>
                )}
              </Field>

              <Field label="Temporary password" error={errors.password?.message}>
                <div className="flex gap-2">
                  <Input className="font-mono text-xs" {...register('password')} />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setValue('password', randomPassword())}
                  >
                    Generate
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  They can change this after first login.
                </p>
              </Field>

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Adding…
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" /> Add accountant
                    </>
                  )}
                </Button>
              </div>
              {/* hidden field to keep watch happy */}
              <input type="hidden" value={watch('password')} readOnly />
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
