'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/app/page-shell';
import { PaymentHeadForm } from '@/components/firm/payment-head-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { paymentHeadsApi, type PaymentHeadNode } from '@/lib/payment-heads-api';
import { extractApiError } from '@/lib/api-client';

export default function PaymentHeadsPage() {
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState<{
    open: boolean;
    parent: PaymentHeadNode | null;
    initial: PaymentHeadNode | null;
  }>({ open: false, parent: null, initial: null });

  const { data, isLoading } = useQuery({
    queryKey: ['payment-heads'],
    queryFn: paymentHeadsApi.list,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => paymentHeadsApi.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['payment-heads'] });
      toast.success('Category deleted');
    },
    onError: (err) => {
      toast.error('Delete failed', { description: extractApiError(err) });
    },
  });

  const open = (parent: PaymentHeadNode | null, initial: PaymentHeadNode | null) =>
    setFormState({ open: true, parent, initial });
  const close = () => setFormState({ open: false, parent: null, initial: null });

  return (
    <>
      <PageShell
        title="Expense categories"
        subtitle="Main categories group your spend. Sub-categories refine how invoices are classified (e.g. Machinery Maintenance under Manufacturing Expenses)."
        actions={
          <Button onClick={() => open(null, null)}>
            <Plus className="h-4 w-4" /> Add main category
          </Button>
        }
      >
        {isLoading && <Skeleton className="h-48 w-full" />}
        {!isLoading && data?.length === 0 && (
          <div className="rounded-lg border border-dashed border-border/60 p-10 text-center">
            <ListChecks className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground">No payment heads yet.</p>
            <Button className="mt-3" size="sm" onClick={() => open(null, null)}>
              <Plus className="h-4 w-4" /> Create your first category
            </Button>
          </div>
        )}
        <div className="space-y-3">
          {data?.map((head) => (
            <div
              key={head.id}
              className="rounded-lg border border-border/60 bg-card/40 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {head.name}{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({head.code})
                    </span>
                  </p>
                  {head.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{head.description}</p>
                  )}
                  <HeadMeta head={head} />
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="outline" onClick={() => open(head, null)} title="Add sub-category">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => open(null, head)} title="Edit main category">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(head.id)}
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {head.children && head.children.length > 0 && (
                <p className="mt-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Sub-categories
                </p>
              )}
              {head.children && head.children.length > 0 && (
                <ul className="mt-1 space-y-1.5 border-l border-border/60 pl-4">
                  {head.children.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between text-sm text-muted-foreground"
                    >
                      <span className="min-w-0 flex-1">
                        <span>
                          {c.name}{' '}
                          <span className="font-mono text-[10px]">({c.code})</span>
                        </span>
                        <HeadMeta head={c} className="mt-1" />
                      </span>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          onClick={() => open(head, c)}
                          title="Edit"
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(c.id)}
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </PageShell>

      <PaymentHeadForm
        open={formState.open}
        parent={formState.parent}
        initial={formState.initial}
        onClose={close}
      />
    </>
  );
}

function HeadMeta({ head, className }: { head: PaymentHeadNode; className?: string }) {
  return (
    <div className={`mt-1 flex flex-wrap items-center gap-1.5 ${className ?? ''}`}>
      {head.businessType && (
        <Badge variant="secondary" className="text-[10px] font-normal">
          {head.businessType}
        </Badge>
      )}
      {head.commonVendors?.slice(0, 3).map((v) => (
        <Badge key={v} variant="outline" className="text-[10px] font-normal">
          {v}
        </Badge>
      ))}
      {head.smartCategorization === false && (
        <Badge variant="outline" className="text-[10px] font-normal">
          Manual only
        </Badge>
      )}
    </div>
  );
}
