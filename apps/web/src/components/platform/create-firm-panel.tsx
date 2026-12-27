'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Check,
  CircleAlert,
  Copy,
  FileSignature,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import { tenantsApi } from '@/lib/tenants-api';
import { extractApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type {
  AgreementDto,
  CreateTenantResponse,
  ExtractAgreementPlanResponse,
} from '@fin-bridge/types';

interface CreateFirmPanelProps {
  open: boolean;
  onClose: () => void;
}

const schema = z.object({
  agreementId: z.string().uuid('Pick a firm from the dropdown'),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, digits, hyphens only'),
  name: z.string().min(2, 'Firm name required'),
  legalName: z.string().optional(),
  primaryContactEmail: z.string().email().optional().or(z.literal('')),
  adminName: z.string().min(2, 'Admin name required'),
  adminEmail: z.string().email('Valid admin email required'),
  adminPassword: z.string().min(6).max(64).optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

export function CreateFirmPanel({ open, onClose }: CreateFirmPanelProps) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [extraction, setExtraction] = useState<ExtractAgreementPlanResponse | null>(null);
  const [result, setResult] = useState<CreateTenantResponse | null>(null);

  const { data: openAgreements, isLoading: agreementsLoading } = useQuery({
    queryKey: ['agreements', 'open'],
    queryFn: () => agreementsApi.list({ open: true }),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { agreementId: '' },
  });

  const agreementId = watch('agreementId');
  const firmName = watch('name');

  const selectedAgreement = useMemo<AgreementDto | undefined>(
    () => openAgreements?.find((a) => a.id === agreementId),
    [openAgreements, agreementId],
  );

  // When an agreement is picked, prefill firm fields and reset extraction state.
  useEffect(() => {
    if (!selectedAgreement) return;
    setValue('name', selectedAgreement.firmName, { shouldValidate: false });
    setValue('slug', selectedAgreement.slug, { shouldValidate: false });
    setValue('adminName', selectedAgreement.primaryAdminName, { shouldValidate: false });
    setValue('adminEmail', selectedAgreement.primaryAdminEmail, { shouldValidate: false });
    setValue('primaryContactEmail', selectedAgreement.primaryAdminEmail, { shouldValidate: false });
    setExtraction(null);
    setFile(null);
  }, [selectedAgreement, setValue]);

  const extractMutation = useMutation({
    mutationFn: async () => {
      if (!agreementId) throw new Error('Pick an agreement first');
      return tenantsApi.extractPlan(agreementId, file);
    },
    onSuccess: (data) => {
      setExtraction(data);
      toast.success('AI extraction complete', {
        description: `Detected ${data.plan} plan at ${Math.round(data.confidence * 100)}% confidence.`,
      });
    },
    onError: (err) => {
      toast.error('AI extraction failed', { description: extractApiError(err) });
    },
  });

  const createMutation = useMutation({
    mutationFn: (body: FormValues) =>
      tenantsApi.create({
        slug: body.slug,
        name: body.name,
        legalName: body.legalName || undefined,
        primaryContactEmail: body.primaryContactEmail || undefined,
        adminEmail: body.adminEmail,
        adminName: body.adminName,
        adminPassword: body.adminPassword || undefined,
        agreementId: body.agreementId,
      }),
    onSuccess: (data) => {
      setResult(data);
      void queryClient.invalidateQueries({ queryKey: ['tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['agreements'] });
      void queryClient.invalidateQueries({ queryKey: ['agreements', 'open'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'platform'] });
      toast.success('Firm provisioned', {
        description: `${data.tenant.name} is on the ${data.tenant.plan} plan. Subscription is PENDING payment.`,
      });
    },
    onError: (err) => {
      toast.error('Could not create firm', { description: extractApiError(err) });
    },
  });

  const close = () => {
    reset();
    setFile(null);
    setExtraction(null);
    setResult(null);
    onClose();
  };

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  if (!open) return null;

  const extractDisabled =
    !agreementId || (!file && !selectedAgreement?.agreementPdfUrl) || extractMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-2xl border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-primary" />
              {result ? 'Firm ready' : 'Create accounting firm'}
            </CardTitle>
            <CardDescription>
              {result
                ? 'Subscription is PENDING. The firm admin completes payment on first login.'
                : 'Pick an existing agreement, upload the signed PDF, and AI will detect the plan.'}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent>
          {result ? (
            <ResultPanel result={result} onClose={close} onCopy={copy} />
          ) : (
            <form
              className="space-y-5"
              onSubmit={handleSubmit((values) => createMutation.mutate(values))}
            >
              <Section title="1. Choose firm from agreement">
                <div className="space-y-1.5">
                  <Label htmlFor="agreementId">Firm with existing agreement</Label>
                  <select
                    id="agreementId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...register('agreementId')}
                  >
                    <option value="">
                      {agreementsLoading
                        ? 'Loading agreements…'
                        : openAgreements?.length
                          ? '— Select firm —'
                          : 'No open agreements. Create one first.'}
                    </option>
                    {openAgreements?.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.firmName} · {a.plan} · expires{' '}
                        {new Date(a.endDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </option>
                    ))}
                  </select>
                  {errors.agreementId && (
                    <p className="text-xs text-destructive">{errors.agreementId.message}</p>
                  )}
                </div>
              </Section>

              <Section title="2. Upload signed agreement & extract plan">
                <UploadDropzone
                  file={file}
                  onFile={(f) => {
                    setFile(f);
                    setExtraction(null);
                  }}
                  fallbackPdfUrl={selectedAgreement?.agreementPdfUrl ?? null}
                  disabled={!agreementId}
                />
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/30 p-3">
                  <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                    {extraction ? (
                      <span className="text-foreground">
                        ✓ AI detected{' '}
                        <span className="font-semibold">{extraction.plan}</span> plan ·{' '}
                        {Math.round(extraction.confidence * 100)}% confidence
                      </span>
                    ) : (
                      <span>
                        AI will read the PDF and lock in the plan. The platform admin cannot override it.
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={extractDisabled}
                    onClick={() => extractMutation.mutate()}
                  >
                    {extractMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Extracting…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" /> Run AI extraction
                      </>
                    )}
                  </Button>
                </div>

                <AnimatePresence>
                  {extraction && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-2"
                    >
                      <ReadOnlyPlanField plan={extraction.plan} confidence={extraction.confidence} />
                      <SignatureBadge present={extraction.signaturePresent} />
                      {extraction.reasoning && !isFallbackReasoning(extraction.reasoning) && (
                        <p className="rounded-lg border border-border/60 bg-muted/30 p-2 text-xs text-muted-foreground">
                          {extraction.reasoning}
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </Section>

              <Section title="3. Firm details">
                <Field label="Firm name" error={errors.name?.message}>
                  <Input
                    placeholder="Stellar & Co"
                    {...register('name', {
                      onChange: (e) => {
                        if (!watch('slug') || watch('slug') === slugify(firmName ?? '')) {
                          setValue('slug', slugify(e.target.value));
                        }
                      },
                    })}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="URL slug (from agreement)" error={errors.slug?.message}>
                    <Input
                      placeholder="stellar-co"
                      readOnly={Boolean(selectedAgreement)}
                      className={selectedAgreement ? 'bg-muted/40' : undefined}
                      {...register('slug')}
                    />
                  </Field>
                  <Field label="Legal name (optional)">
                    <Input {...register('legalName')} />
                  </Field>
                </div>
                <Field label="Primary contact email (optional)" error={errors.primaryContactEmail?.message}>
                  <Input type="email" {...register('primaryContactEmail')} />
                </Field>
              </Section>

              <Section title="4. Firm administrator">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" error={errors.adminName?.message}>
                    <Input {...register('adminName')} />
                  </Field>
                  <Field label="Work email" error={errors.adminEmail?.message}>
                    <Input type="email" {...register('adminEmail')} />
                  </Field>
                </div>
                <Field
                  label="Temporary password (optional)"
                  error={errors.adminPassword?.message}
                >
                  <Input
                    type="text"
                    placeholder="leave blank to auto-generate"
                    {...register('adminPassword')}
                  />
                </Field>
              </Section>

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={createMutation.isPending || !extraction}
                  title={extraction ? '' : 'Run AI extraction first'}
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Creating firm…
                    </>
                  ) : (
                    <>
                      <Building2 className="h-4 w-4" /> Create firm
                    </>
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

function UploadDropzone({
  file,
  onFile,
  fallbackPdfUrl,
  disabled,
}: {
  file: File | null;
  onFile: (f: File | null) => void;
  fallbackPdfUrl: string | null;
  disabled: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border border-dashed p-4 transition-colors',
        disabled
          ? 'cursor-not-allowed border-border/40 bg-muted/10 opacity-60'
          : 'border-border/60 hover:bg-muted/20',
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/30">
          <FileSignature className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          {file ? (
            <>
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(0)} KB · ready for AI extraction
              </p>
            </>
          ) : fallbackPdfUrl ? (
            <>
              <p className="text-sm font-medium">Using generated agreement PDF</p>
              <p className="text-xs text-muted-foreground">
                Upload a signed scan instead, or run AI directly on the generated PDF.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium">Upload signed agreement PDF</p>
              <p className="text-xs text-muted-foreground">PDF or image · max 15 MB</p>
            </>
          )}
        </div>
        <label
          className={cn(
            'inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium',
            'hover:bg-accent hover:text-accent-foreground',
            disabled && 'pointer-events-none',
          )}
        >
          <Upload className="h-4 w-4" /> Choose file
          <input
            type="file"
            className="hidden"
            accept=".pdf,application/pdf,image/*"
            disabled={disabled}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
    </div>
  );
}

function isFallbackReasoning(reasoning: string): boolean {
  const lc = reasoning.toLowerCase();
  return (
    lc.includes('mock fallback') ||
    lc.includes('document fetch failed') ||
    lc.includes('ai call failed') ||
    lc.includes('openai unavailable')
  );
}

function ReadOnlyPlanField({
  plan,
  confidence,
}: {
  plan: 'STARTER' | 'GROWTH' | 'ENTERPRISE';
  confidence: number;
}) {
  const confPct = Math.round(confidence * 100);
  return (
    <div className="rounded-lg border border-success/30 bg-success/5 p-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-success">Plan (AI-locked)</p>
          <p className="text-lg font-semibold">{plan}</p>
        </div>
        <Badge
          variant={confidence >= 0.8 ? 'success' : confidence >= 0.5 ? 'warning' : 'destructive'}
        >
          {confPct}% confidence
        </Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Extracted from the signed agreement — cannot be overridden by platform admin.
      </p>
    </div>
  );
}

function SignatureBadge({ present }: { present: boolean }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-md border p-2 text-xs',
        present
          ? 'border-success/30 bg-success/5 text-success'
          : 'border-warning/30 bg-warning/5 text-warning',
      )}
    >
      {present ? <Check className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}
      <span>{present ? 'Signature detected on agreement' : 'No signature detected — review before creating'}</span>
    </div>
  );
}

function ResultPanel({
  result,
  onClose,
  onCopy,
}: {
  result: CreateTenantResponse;
  onClose: () => void;
  onCopy: (text: string, label: string) => Promise<void> | void;
}) {
  return (
    <div className="space-y-4 text-sm">
      <div className="rounded-lg border border-success/30 bg-success/10 p-4">
        <div className="flex items-center gap-2 text-success">
          <Check className="h-5 w-5" />
          <p className="font-medium">{result.tenant.name} provisioned</p>
        </div>
        <p className="mt-1 text-xs text-success/80">
          Plan: {result.tenant.plan} · Subscription PENDING (firm admin pays on first login)
        </p>
      </div>

      <div className="space-y-3">
        <CopyRow label="Invite email" value={result.inviteEmail} onCopy={onCopy} />
        <CopyRow label="Temporary password" value={result.temporaryPassword} onCopy={onCopy} mono />
        <CopyRow label="Setup link" value={result.setupLink} onCopy={onCopy} />
      </div>

      <p className="text-xs text-muted-foreground">
        Email delivery is not wired in this MVP — copy and send manually.
      </p>
      <Button className="w-full" onClick={onClose}>
        Done
      </Button>
    </div>
  );
}

function CopyRow({
  label,
  value,
  mono,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  onCopy: (text: string, label: string) => Promise<void> | void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className={cn(mono && 'font-mono text-xs')} />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => void onCopy(value, label)}
        >
          <Copy className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
