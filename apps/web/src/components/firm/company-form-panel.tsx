'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Copy, Loader2, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { companiesApi } from '@/lib/companies-api';
import { extractApiError } from '@/lib/api-client';
import type { CompanyDto } from '@fin-bridge/types';

const INDUSTRIES = [
  'Manufacturing',
  'IT Services',
  'Consulting',
  'Retail',
  'Construction',
  'Healthcare',
  'Logistics',
  'Real Estate',
  'Hospitality',
  'Other',
] as const;

const companyFields = {
  name: z.string().min(2, 'Company name required'),
  legalName: z.string().optional(),
  industry: z.string().optional(),
  gstin: z
    .string()
    .optional()
    .refine(
      (v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/i.test(v),
      'Must be a 15-character GSTIN or empty',
    ),
  pan: z
    .string()
    .optional()
    .refine((v) => !v || /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(v), 'Must be a 10-character PAN or empty'),
  address: z.string().optional(),
  defaultCurrency: z.string().default('INR'),
};

const editSchema = z.object(companyFields);
const createSchema = z.object({
  ...companyFields,
  adminName: z.string().min(2, 'Admin name required'),
  adminEmail: z.string().email('Valid email required'),
  adminPassword: z.string().min(6, 'Min 6 characters'),
});

type EditValues = z.infer<typeof editSchema>;
type CreateValues = z.infer<typeof createSchema>;

function randomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

interface CompanyFormPanelProps {
  open: boolean;
  onClose: () => void;
  initial?: CompanyDto | null;
}

export function CompanyFormPanel({ open, onClose, initial }: CompanyFormPanelProps) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(initial);
  const [created, setCreated] = useState<{
    companyName: string;
    adminEmail: string;
    adminPassword: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateValues | EditValues>({
    resolver: zodResolver(isEdit ? editSchema : createSchema),
    defaultValues: {
      name: '',
      legalName: '',
      industry: '',
      gstin: '',
      pan: '',
      address: '',
      defaultCurrency: 'INR',
      adminName: '',
      adminEmail: '',
      adminPassword: randomPassword(),
    },
  });

  useEffect(() => {
    if (open) {
      setCreated(null);
      reset({
        name: initial?.name ?? '',
        legalName: initial?.legalName ?? '',
        industry: initial?.industry ?? '',
        gstin: initial?.gstin ?? '',
        pan: initial?.pan ?? '',
        address: initial?.address ?? '',
        defaultCurrency: initial?.defaultCurrency ?? 'INR',
        adminName: '',
        adminEmail: '',
        adminPassword: randomPassword(),
      });
    }
  }, [open, initial, reset]);

  const mutation = useMutation({
    mutationFn: async (values: CreateValues | EditValues) => {
      const base = {
        name: values.name,
        legalName: values.legalName || undefined,
        industry: values.industry || undefined,
        gstin: values.gstin || undefined,
        pan: values.pan || undefined,
        address: values.address || undefined,
        defaultCurrency: values.defaultCurrency || 'INR',
      };
      if (isEdit && initial) return companiesApi.update(initial.id, base);
      const v = values as CreateValues;
      return companiesApi.create({
        ...base,
        admin: { name: v.adminName, email: v.adminEmail, password: v.adminPassword },
      });
    },
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'firm'] });
      if (isEdit) {
        toast.success('Company updated', { description: data.name });
        close();
        return;
      }
      const v = variables as CreateValues;
      setCreated({
        companyName: data.name,
        adminEmail: v.adminEmail,
        adminPassword: v.adminPassword,
      });
      toast.success('Company created', { description: data.name });
    },
    onError: (err) => {
      toast.error(isEdit ? 'Update failed' : 'Create failed', {
        description: extractApiError(err),
      });
    },
  });

  const close = () => {
    reset();
    setCreated(null);
    onClose();
  };

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  if (!open) return null;

  return (
    <CompanyFormBody
      isEdit={isEdit}
      created={created}
      close={close}
      copy={copy}
      register={register}
      errors={errors}
      handleSubmit={handleSubmit}
      mutation={mutation}
    />
  );
}

function CompanyFormBody({
  isEdit,
  created,
  close,
  copy,
  register,
  errors,
  handleSubmit,
  mutation,
}: {
  isEdit: boolean;
  created: { companyName: string; adminEmail: string; adminPassword: string } | null;
  close: () => void;
  copy: (text: string, label: string) => Promise<void>;
  register: ReturnType<typeof useForm<CreateValues | EditValues>>['register'];
  errors: ReturnType<typeof useForm<CreateValues | EditValues>>['formState']['errors'];
  handleSubmit: ReturnType<typeof useForm<CreateValues | EditValues>>['handleSubmit'];
  mutation: { isPending: boolean; mutate: (v: CreateValues | EditValues) => void };
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-xl border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-primary" />
              {created ? 'Company onboarded' : isEdit ? 'Edit company' : 'Onboard new company'}
            </CardTitle>
            <CardDescription>
              {created
                ? 'Share login credentials with the company admin.'
                : isEdit
                  ? 'Update company details. Status changes use the row actions.'
                  : 'Add a client company and its company admin in one step.'}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {created ? (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="font-medium text-success">{created.companyName}</p>
                <p className="text-xs text-success/80">Company admin: {created.adminEmail}</p>
              </div>
              <div className="space-y-1.5">
                <Label>Login password</Label>
                <PasswordCopyRow
                  value={created.adminPassword}
                  onCopy={() => void copy(created.adminPassword, 'Password')}
                />
              </div>
              <Button className="w-full" onClick={close}>
                Done
              </Button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
              <Field label="Company name" error={errors.name?.message}>
                <Input placeholder="Acme Pvt Ltd" {...register('name')} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Legal name (optional)">
                  <Input {...register('legalName')} />
                </Field>
                <Field label="Industry">
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...register('industry')}
                  >
                    <option value="">—</option>
                    {INDUSTRIES.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="GSTIN (optional)" error={errors.gstin?.message}>
                  <Input placeholder="27ABCDE1234F1Z5" {...register('gstin')} />
                </Field>
                <Field label="PAN (optional)" error={errors.pan?.message}>
                  <Input placeholder="ABCDE1234F" {...register('pan')} />
                </Field>
              </div>
              <Field label="Address (optional)">
                <Input placeholder="Mumbai, MH" {...register('address')} />
              </Field>
              <Field label="Default currency">
                <Input maxLength={6} {...register('defaultCurrency')} />
              </Field>
              {!isEdit && (
                <>
                  <div className="border-t border-border/60 pt-4">
                    <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                      <UserPlus className="h-4 w-4 text-primary" />
                      Company admin
                    </p>
                    <div className="space-y-4">
                      <Field label="Admin name" error={'adminName' in errors ? errors.adminName?.message : undefined}>
                        <Input placeholder="Priya Sharma" {...register('adminName' as keyof CreateValues)} />
                      </Field>
                      <Field label="Admin email" error={'adminEmail' in errors ? errors.adminEmail?.message : undefined}>
                        <Input type="email" placeholder="admin@company.com" {...register('adminEmail' as keyof CreateValues)} />
                      </Field>
                      <Field label="Role">
                        <div className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">
                          <Badge variant="outline" className="text-xs">
                            Company Admin
                          </Badge>
                          <span className="ml-2 text-xs text-muted-foreground">
                            Sees only this company after login.
                          </span>
                        </div>
                      </Field>
                      <Field label="Temporary password" error={'adminPassword' in errors ? errors.adminPassword?.message : undefined}>
                        <Input type="text" className="font-mono text-xs" {...register('adminPassword' as keyof CreateValues)} />
                      </Field>
                    </div>
                  </div>
                </>
              )}
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isEdit ? 'Saving…' : 'Creating…'}
                    </>
                  ) : isEdit ? (
                    'Save changes'
                  ) : (
                    'Create company'
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PasswordCopyRow({ value, onCopy }: { value: string; onCopy: () => void }) {
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} className="font-mono text-xs" />
      <Button type="button" variant="outline" size="icon" onClick={onCopy}>
        <Copy className="h-4 w-4" />
      </Button>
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
