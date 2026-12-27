'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Palette, Save, Settings as SettingsIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageShell } from '@/components/app/page-shell';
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
import { Skeleton } from '@/components/ui/skeleton';
import { tenantsApi } from '@/lib/tenants-api';
import { extractApiError } from '@/lib/api-client';

const TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

const schema = z.object({
  name: z.string().min(2, 'Firm name required'),
  legalName: z.string().optional(),
  primaryContactEmail: z.string().email('Valid email required').optional().or(z.literal('')),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/i, 'Use #RRGGBB hex')
    .optional()
    .or(z.literal('')),
  logoUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  defaultCurrency: z.string(),
  timezone: z.string(),
  notifyOnReview: z.boolean(),
  notifyOnLowConfidence: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

interface BrandingShape {
  primaryColor?: string;
  logoUrl?: string;
  defaultCurrency?: string;
  timezone?: string;
  notifications?: {
    onReview?: boolean;
    onLowConfidence?: boolean;
  };
}

export default function FirmSettingsPage() {
  const queryClient = useQueryClient();
  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenants', 'me'],
    queryFn: tenantsApi.me,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      legalName: '',
      primaryContactEmail: '',
      primaryColor: '#6366f1',
      logoUrl: '',
      defaultCurrency: 'INR',
      timezone: 'Asia/Kolkata',
      notifyOnReview: true,
      notifyOnLowConfidence: true,
    },
  });

  useEffect(() => {
    if (!tenant) return;
    const b = (tenant.branding ?? {}) as BrandingShape;
    reset({
      name: tenant.name,
      legalName: tenant.legalName ?? '',
      primaryContactEmail: tenant.primaryContactEmail ?? '',
      primaryColor: b.primaryColor ?? '#6366f1',
      logoUrl: b.logoUrl ?? '',
      defaultCurrency: b.defaultCurrency ?? 'INR',
      timezone: b.timezone ?? 'Asia/Kolkata',
      notifyOnReview: b.notifications?.onReview ?? true,
      notifyOnLowConfidence: b.notifications?.onLowConfidence ?? true,
    });
  }, [tenant, reset]);

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      tenantsApi.updateMe({
        name: v.name,
        legalName: v.legalName || null,
        primaryContactEmail: v.primaryContactEmail || null,
        branding: {
          primaryColor: v.primaryColor || undefined,
          logoUrl: v.logoUrl || undefined,
          defaultCurrency: v.defaultCurrency,
          timezone: v.timezone,
          notifications: {
            onReview: v.notifyOnReview,
            onLowConfidence: v.notifyOnLowConfidence,
          },
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tenants', 'me'] });
      toast.success('Settings saved');
    },
    onError: (err) => {
      toast.error('Save failed', { description: extractApiError(err) });
    },
  });

  if (isLoading) {
    return (
      <PageShell title="Firm settings" subtitle="Branding, currency, timezone, notifications.">
        <Skeleton className="h-64 w-full" />
      </PageShell>
    );
  }

  const color = watch('primaryColor');
  const logoUrl = watch('logoUrl');
  const firmName = watch('name');

  return (
    <PageShell title="Firm settings" subtitle="Branding, currency, timezone, notifications.">
      <form
        className="grid gap-6 lg:grid-cols-[1fr_320px]"
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
      >
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <SettingsIcon className="h-4 w-4 text-primary" /> Firm details
              </CardTitle>
              <CardDescription>
                Shown to your accountants and on documents the firm publishes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Firm name" error={errors.name?.message}>
                <Input {...register('name')} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Legal name (optional)">
                  <Input {...register('legalName')} />
                </Field>
                <Field label="Primary contact email" error={errors.primaryContactEmail?.message}>
                  <Input type="email" {...register('primaryContactEmail')} />
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="h-4 w-4 text-primary" /> Branding
              </CardTitle>
              <CardDescription>Used in dashboards and exported PDFs.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary brand colour" error={errors.primaryColor?.message}>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={color || '#6366f1'}
                      onChange={(e) => reset({ ...watch(), primaryColor: e.target.value })}
                      className="h-10 w-10 cursor-pointer rounded-md border border-input bg-background"
                    />
                    <Input className="font-mono text-xs" {...register('primaryColor')} />
                  </div>
                </Field>
                <Field label="Logo URL (optional)" error={errors.logoUrl?.message}>
                  <Input placeholder="https://…" {...register('logoUrl')} />
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Regional</CardTitle>
              <CardDescription>Currency and timezone defaults across the firm.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Default currency">
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...register('defaultCurrency')}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Timezone">
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...register('timezone')}
                  >
                    {TIMEZONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notifications</CardTitle>
              <CardDescription>What the firm admins are alerted about.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                <input type="checkbox" className="mt-0.5" {...register('notifyOnReview')} />
                <span>
                  <strong>Pending reviews</strong>
                  <p className="text-xs text-muted-foreground">
                    Email firm admins when any transaction is awaiting accountant review.
                  </p>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  {...register('notifyOnLowConfidence')}
                />
                <span>
                  <strong>Low-confidence AI extractions</strong>
                  <p className="text-xs text-muted-foreground">
                    Alert when AI returns &lt;70% confidence on a new invoice.
                  </p>
                </span>
              </label>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => tenant && reset()}
              disabled={!isDirty || mutation.isPending}
            >
              Discard
            </Button>
            <Button type="submit" disabled={mutation.isPending || !isDirty}>
              {mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Save changes
                </>
              )}
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Brand preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="rounded-lg border border-border/60 bg-card p-4"
                style={{ borderTopColor: color, borderTopWidth: 4 }}
              >
                <div className="flex items-center gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="logo"
                      className="h-10 w-10 rounded-md object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-md text-white"
                      style={{ background: color }}
                    >
                      <span className="text-sm font-bold">
                        {(firmName || 'F').slice(0, 1).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold">{firmName || 'Your firm'}</p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      FinBridge accounting workspace
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  <Badge style={{ background: color, color: '#fff', borderColor: color }}>
                    Primary
                  </Badge>
                  <Badge variant="outline">Outline</Badge>
                  <Badge variant="success">Success</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {tenant && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Plan</CardTitle>
                <CardDescription>Managed under Plans & Billing.</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Current</p>
                <p className="mt-0.5 text-lg font-semibold">{tenant.plan}</p>
                <p className="text-xs text-muted-foreground">Status: {tenant.status}</p>
              </CardContent>
            </Card>
          )}
        </aside>
      </form>
    </PageShell>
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
