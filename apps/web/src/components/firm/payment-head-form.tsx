'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, Loader2, ListChecks, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { paymentHeadsApi, type PaymentHeadNode } from '@/lib/payment-heads-api';
import { extractApiError } from '@/lib/api-client';

const BUSINESS_TYPES = [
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

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  code: z
    .string()
    .min(1, 'Code required')
    .max(60)
    .regex(/^[A-Z0-9_-]+$/, 'Use uppercase letters, digits, _ or -'),
  description: z.string().optional(),
  parentId: z.string().optional(),
  businessType: z.string().optional(),
  commonVendors: z.string().optional(),
  smartCategorization: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

function parseVendors(value?: string): string[] {
  if (!value?.trim()) return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function suggestCode(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60);
}

function suggestSubCode(parentCode: string, subName: string): string {
  const suffix = suggestCode(subName);
  const prefix = parentCode.replace(/_+$/, '');
  return `${prefix}_${suffix}`.slice(0, 60);
}

interface PaymentHeadFormProps {
  open: boolean;
  onClose: () => void;
  /** Main category when adding a sub-category via + */
  parent?: PaymentHeadNode | null;
  /** Row being edited */
  initial?: PaymentHeadNode | null;
}

export function PaymentHeadForm({ open, onClose, parent, initial }: PaymentHeadFormProps) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(initial);
  const isSubCreate = Boolean(parent && !initial);
  const isSubEdit = Boolean(initial?.parentId);
  const isSub = isSubCreate || isSubEdit;
  const isMain = !isSub;

  const { data: tree } = useQuery({
    queryKey: ['payment-heads'],
    queryFn: paymentHeadsApi.list,
    enabled: open && isMain && !isEdit,
  });

  const resolvedMainName = useMemo(() => {
    if (parent?.name) return parent.name;
    if (initial?.parentId && tree) {
      for (const h of tree) {
        if (h.id === initial.parentId) return h.name;
        const child = h.children?.find((c) => c.id === initial.parentId);
        if (child) return h.name;
      }
    }
    if (initial?.parentId && tree) {
      const parentNode = tree.find((h) =>
        h.children?.some((c) => c.id === initial.id),
      );
      return parentNode?.name;
    }
    return null;
  }, [parent, initial, tree]);

  const underMainName = parent?.name ?? resolvedMainName;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      code: '',
      description: '',
      parentId: '',
      businessType: '',
      commonVendors: '',
      smartCategorization: true,
    },
  });

  const watched = useWatch({ control });
  const [preview, setPreview] = useState<{
    likelyVendors: string[];
    classificationHints: string[];
  } | null>(null);
  const [applicableIndustries, setApplicableIndustries] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;

    if (isSubCreate && parent) {
      reset({
        name: '',
        code: '',
        description: '',
        parentId: parent.id,
        businessType: parent.businessType ?? '',
        commonVendors: '',
        smartCategorization: true,
      });
    } else if (isEdit && initial) {
      reset({
        name: initial.name,
        code: initial.code,
        description: initial.description ?? '',
        parentId: initial.parentId ?? '',
        businessType: initial.businessType ?? '',
        commonVendors: (initial.commonVendors ?? []).join(', '),
        smartCategorization: initial.smartCategorization ?? true,
      });
    } else {
      reset({
        name: '',
        code: '',
        description: '',
        parentId: '',
        businessType: '',
        commonVendors: '',
        smartCategorization: true,
      });
    }
    setApplicableIndustries(
      isEdit && initial?.applicableIndustries?.length
        ? initial.applicableIndustries
        : parent?.applicableIndustries ?? [],
    );
    setPreview(null);
  }, [open, initial, parent, isSubCreate, isEdit, reset]);

  const previewInput = useMemo(
    () => ({
      name: watched.name ?? '',
      code: (watched.code ?? '').toUpperCase(),
      description: watched.description,
      businessType: (isSub ? parent?.businessType : watched.businessType) || null,
      commonVendors: parseVendors(watched.commonVendors),
    }),
    [watched, isSub, parent?.businessType],
  );

  useEffect(() => {
    if (!open || !watched.smartCategorization || previewInput.name.length < 2) {
      setPreview(null);
      return;
    }
    const t = setTimeout(() => {
      void paymentHeadsApi
        .classificationPreview(previewInput)
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 400);
    return () => clearTimeout(t);
  }, [open, previewInput, watched.smartCategorization]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const parentId = parent?.id || values.parentId || null;
      if (isSubCreate && parent && values.name.trim().toLowerCase() === parent.name.trim().toLowerCase()) {
        throw new Error('Sub-category name must differ from the main category');
      }
      const payload = {
        name: values.name,
        code: values.code,
        description: values.description || undefined,
        parentId: isMain && !isEdit ? values.parentId || null : parentId,
        businessType: isSub ? parent?.businessType ?? null : values.businessType || null,
        commonVendors: parseVendors(values.commonVendors),
        smartCategorization: values.smartCategorization,
        applicableIndustries: applicableIndustries.length ? applicableIndustries : undefined,
      };
      return isEdit && initial
        ? paymentHeadsApi.update(initial.id, payload)
        : paymentHeadsApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payment-heads'] });
      toast.success(
        isEdit
          ? 'Category updated'
          : isSub
            ? `Sub-category added under ${underMainName ?? 'main category'}`
            : 'Main category created',
      );
      close();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : extractApiError(err);
      toast.error(isEdit ? 'Update failed' : 'Create failed', { description: msg });
    },
  });

  const close = () => {
    reset();
    setPreview(null);
    onClose();
  };

  if (!open) return null;

  const title = isEdit
    ? isSub
      ? 'Edit sub-category'
      : 'Edit main category'
    : isSub
      ? 'New sub-category'
      : 'New main category';

  const description = isSub
    ? 'Sub-categories sit inside a main category — e.g. Machinery Maintenance under Manufacturing Expenses.'
    : 'Main categories are top-level groups. Add sub-categories later for finer invoice matching.';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm">
      <Card className="my-6 w-full max-w-lg border-border/70 shadow-2xl">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ListChecks className="h-5 w-5 text-primary" />
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={close} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {isSub && underMainName && (
            <div className="mb-4 flex items-center gap-1 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Main category</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium text-foreground">{underMainName}</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-primary">{isEdit ? initial?.name : 'New sub-category'}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
            {isMain && !isEdit && (
              <Field
                label="Add under existing main category (optional)"
                hint="Leave as None to create a new top-level category."
              >
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  {...register('parentId')}
                >
                  <option value="">None — new main category</option>
                  {tree?.map((h) => (
                    <option key={h.id} value={h.id}>
                      Sub-category of: {h.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <Field
              label={isSub ? 'Sub-category name' : 'Category name'}
              error={errors.name?.message}
              hint={
                isSub
                  ? 'Must be specific — not the same as the main category.'
                  : undefined
              }
            >
              <Input
                placeholder={
                  isSub ? 'Machinery Maintenance' : 'Manufacturing Expenses'
                }
                {...register('name', {
                  onBlur: (e) => {
                    const n = e.target.value.trim();
                    if (!n || isEdit) return;
                    if (isSubCreate && parent && !watched.code) {
                      setValue('code', suggestSubCode(parent.code, n));
                    } else if (isMain && !watched.code) {
                      setValue('code', suggestCode(n));
                    }
                  },
                })}
              />
            </Field>

            <Field label="Code" error={errors.code?.message}>
              <Input
                placeholder={isSub ? 'MFG_MACH_MAINT' : 'MFG_EXP'}
                className="font-mono uppercase"
                {...register('code', {
                  setValueAs: (v) => (typeof v === 'string' ? v.toUpperCase() : v),
                })}
              />
            </Field>

            {isMain && (
              <>
                <Field label="Description (optional)">
                  <Input
                    placeholder="Factory and machinery-related expenses"
                    {...register('description')}
                  />
                </Field>
                <Field label="Business type">
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...register('businessType')}
                  >
                    <option value="">— Select —</option>
                    {BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Applicable industries">
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 p-3">
                    {BUSINESS_TYPES.map((ind) => (
                      <label key={ind} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          className="rounded border-input"
                          checked={applicableIndustries.includes(ind)}
                          onChange={(e) => {
                            setApplicableIndustries((prev) =>
                              e.target.checked
                                ? [...prev, ind]
                                : prev.filter((x) => x !== ind),
                            );
                          }}
                        />
                        {ind}
                      </label>
                    ))}
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    AI uses these to match categories for companies in those sectors.
                  </p>
                </Field>
              </>
            )}

            {isSub && (
              <Field label="Description (optional)">
                <Input
                  placeholder="e.g. Repairs, spare parts, AMC contracts"
                  {...register('description')}
                />
              </Field>
            )}

            <Field label="Common vendors (optional)">
              <Input
                placeholder="Siemens, Bosch, Larsen & Toubro"
                {...register('commonVendors')}
              />
            </Field>

            <label className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/20 p-3">
              <input
                type="checkbox"
                className="mt-0.5 rounded border-input"
                {...register('smartCategorization')}
              />
              <div>
                <p className="text-sm font-medium">Smart categorization</p>
                <p className="text-xs text-muted-foreground">
                  FinBridge will automatically match invoices to this{' '}
                  {isSub ? 'sub-category' : 'category'}.
                </p>
              </div>
            </label>

            {watched.smartCategorization && preview && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                <p className="mb-2 flex items-center gap-1.5 font-medium text-foreground">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Classification preview
                </p>
                {preview.likelyVendors.length > 0 && (
                  <div className="mb-2">
                    <p className="text-xs text-muted-foreground">Likely vendors</p>
                    <ul className="mt-1 space-y-0.5">
                      {preview.likelyVendors.map((v) => (
                        <li key={v} className="flex items-center gap-1.5 text-xs">
                          <Check className="h-3 w-3 text-success" />
                          {v}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {preview.classificationHints.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground">Will also match on</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {preview.classificationHints.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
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
                ) : isSub ? (
                  'Create sub-category'
                ) : (
                  'Create main category'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
