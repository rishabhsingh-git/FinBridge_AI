'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileSignature, Loader2, X } from 'lucide-react';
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
import { agreementsApi } from '@/lib/agreements-api';
import { extractApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { AgreementDto } from '@fin-bridge/types';

const schema = z.object({
  slug: z
    .string()
    .min(2, 'Slug required')
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, digits, hyphens only'),
  firmName: z.string().min(2, 'Firm name required'),
  businessAddress: z.string().optional(),
  gstNumber: z
    .string()
    .optional()
    .refine(
      (v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/i.test(v),
      'Must be a 15-character GSTIN or empty',
    ),
  plan: z.enum(['STARTER', 'GROWTH', 'ENTERPRISE']),
  primaryAdminName: z.string().min(2, 'Admin name required'),
  primaryAdminEmail: z.string().email('Valid email required'),
  signedBy: z.string().min(2, 'Signature name required'),
  declarationAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the declaration' }),
  }),
});

type FormValues = z.infer<typeof schema>;

interface CreateAgreementPanelProps {
  open: boolean;
  onClose: () => void;
}

const PLANS: Array<{
  code: 'STARTER' | 'GROWTH' | 'ENTERPRISE';
  name: string;
  tagline: string;
  highlight?: boolean;
}> = [
  { code: 'STARTER', name: 'Starter', tagline: 'Solo bookkeepers' },
  { code: 'GROWTH', name: 'Growth', tagline: 'Most popular', highlight: true },
  { code: 'ENTERPRISE', name: 'Enterprise', tagline: 'Multi-partner firms' },
];

export function CreateAgreementPanel({ open, onClose }: CreateAgreementPanelProps) {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<AgreementDto | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      plan: 'GROWTH',
      declarationAccepted: false as unknown as true,
    },
  });

  const firmName = watch('firmName');
  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);

  const mutation = useMutation({
    mutationFn: agreementsApi.create,
    onSuccess: (data) => {
      setResult(data);
      void queryClient.invalidateQueries({ queryKey: ['agreements'] });
      toast.success('Agreement created', {
        description: `${data.firmName} — valid until ${new Date(data.endDate).toLocaleDateString('en-IN')}.`,
      });
    },
    onError: (err) => {
      toast.error('Could not create agreement', {
        description: extractApiError(err),
      });
    },
  });

  const close = () => {
    reset();
    setResult(null);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-2xl border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileSignature className="h-5 w-5 text-primary" />
              {result ? 'Agreement generated' : 'New subscription agreement'}
            </CardTitle>
            <CardDescription>
              {result
                ? 'PDF stored. Use the Create Firm flow to provision the tenant.'
                : 'Generates a 1-month subscription agreement PDF for the firm to sign.'}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent>
          {result ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-success/30 bg-success/10 p-4">
                <p className="text-sm font-medium text-success">{result.firmName}</p>
                <p className="mt-1 text-xs text-success/80">
                  Plan: {result.plan} · Valid {new Date(result.startDate).toLocaleDateString('en-IN')} →{' '}
                  {new Date(result.endDate).toLocaleDateString('en-IN')}
                </p>
              </div>
              {result.agreementPdfUrl && (
                <a
                  href={result.agreementPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center text-sm text-primary underline-offset-2 hover:underline"
                >
                  Open generated agreement PDF →
                </a>
              )}
              <Button className="w-full" onClick={close}>
                Done
              </Button>
            </div>
          ) : (
            <form
              className="space-y-5"
              onSubmit={handleSubmit((values) => {
                mutation.mutate({
                  slug: values.slug,
                  firmName: values.firmName,
                  businessAddress: values.businessAddress || undefined,
                  gstNumber: values.gstNumber || undefined,
                  plan: values.plan,
                  primaryAdminName: values.primaryAdminName,
                  primaryAdminEmail: values.primaryAdminEmail,
                  signedBy: values.signedBy,
                  declarationAccepted: true,
                });
              })}
            >
              <Section title="Firm information">
                <Field label="Firm name" error={errors.firmName?.message}>
                  <Input
                    placeholder="Stellar & Co"
                    {...register('firmName', {
                      onChange: (e) => {
                        if (!watch('slug') || watch('slug') === slugify(firmName ?? '')) {
                          setValue('slug', slugify(e.target.value));
                        }
                      },
                    })}
                  />
                </Field>
                <Field label="URL slug (used as tenant identifier)" error={errors.slug?.message}>
                  <Input placeholder="stellar-co" {...register('slug')} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Business address (optional)" error={errors.businessAddress?.message}>
                    <Input placeholder="Mumbai, MH" {...register('businessAddress')} />
                  </Field>
                  <Field label="GSTIN (optional)" error={errors.gstNumber?.message}>
                    <Input placeholder="27ABCDE1234F1Z5" {...register('gstNumber')} />
                  </Field>
                </div>
              </Section>

              <Section title="Plan (1-month term)">
                <div className="grid gap-2 sm:grid-cols-3">
                  {PLANS.map((p) => {
                    const active = watch('plan') === p.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => setValue('plan', p.code, { shouldValidate: true })}
                        className={cn(
                          'rounded-lg border p-3 text-left transition-all',
                          active
                            ? 'border-primary bg-primary/5 shadow-[0_0_0_3px_hsl(var(--primary)/0.12)]'
                            : 'border-border/60 hover:bg-muted/40',
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold">{p.name}</p>
                          {p.highlight && (
                            <Badge variant="default" className="text-[10px]">
                              Popular
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{p.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section title="Primary administrator (contact only)">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" error={errors.primaryAdminName?.message}>
                    <Input {...register('primaryAdminName')} />
                  </Field>
                  <Field label="Email" error={errors.primaryAdminEmail?.message}>
                    <Input type="email" {...register('primaryAdminEmail')} />
                  </Field>
                </div>
                <p className="text-xs text-muted-foreground">
                  No user account is created here. The firm admin user is created during Create Firm.
                </p>
              </Section>

              <Section title="Declaration & signature">
                <p className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
                  This agreement is a 1-month subscription term. The firm agrees to the selected
                  FinBridge plan; the document is binding upon typed signature per the IT Act, 2000.
                </p>
                <Field label="Signature (typed)" error={errors.signedBy?.message}>
                  <Input
                    placeholder="Type your full name"
                    className="font-serif italic"
                    {...register('signedBy')}
                  />
                </Field>
                <label className="flex items-start gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    {...register('declarationAccepted')}
                  />
                  <span>I accept the declaration above.</span>
                </label>
                {errors.declarationAccepted && (
                  <p className="text-xs text-destructive">{errors.declarationAccepted.message}</p>
                )}
              </Section>

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Generating PDF…
                    </>
                  ) : (
                    'Generate agreement PDF'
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="space-y-3">{children}</div>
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
