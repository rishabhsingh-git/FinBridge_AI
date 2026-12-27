'use client';

import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MessageCircleQuestion,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ReviewActionRequest, TransactionDto } from '@fin-bridge/types';
import {
  canFirmAdminReview,
  isEscalatedForSupervision,
} from '@fin-bridge/types';
import { PageShell } from '@/components/app/page-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentPreview } from '@/components/review/document-preview';
import { ExtractionFields } from '@/components/review/extraction-fields';
import { AnomalyList } from '@/components/review/anomaly-list';
import { CopilotPanel } from '@/components/review/copilot-panel';
import { documentsApi } from '@/lib/documents-api';
import { transactionsApi } from '@/lib/transactions-api';
import { extractApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { companiesApi } from '@/lib/companies-api';
import { useEffect, useMemo, useState } from 'react';
import { DocumentComments } from '@/components/review/document-comments';
import { TransactionCategoryFields } from '@/components/review/transaction-category-fields';
import { ExtractionHero } from '@/components/review/extraction-hero';
import { ExtractionPreview } from '@/components/review/extraction-preview';
import { ClarificationPanel } from '@/components/review/clarification-panel';
import { DocumentTimeline } from '@/components/review/document-timeline';
import { AiFieldInsights } from '@/components/review/ai-field-insights';
import { ReExtractToolbar } from '@/components/review/re-extract-toolbar';
import { WorkflowPipeline } from '@/components/review/workflow-pipeline';
import { WorkflowActionBar } from '@/components/review/workflow-action-bar';
import { ChevronDown } from 'lucide-react';
import { ROLES } from '@fin-bridge/types';

const STATUS_TONE: Record<string, 'success' | 'warning' | 'destructive' | 'default'> = {
  APPROVED: 'success',
  REJECTED: 'destructive',
  UNDER_REVIEW: 'warning',
  NEEDS_INFO: 'warning',
  PENDING: 'default',
};

export default function ReviewWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const documentId = params.id;
  const user = useAuthStore((s) => s.user);
  const isFirmAdmin = user?.role === 'FIRM_ADMIN';
  const isAccountant = user?.role === 'ACCOUNTANT';
  const isCompanyUser =
    user?.role === ROLES.COMPANY_ADMIN || user?.role === ROLES.COMPANY_USER;
  const queryClient = useQueryClient();
  const [transaction, setTransaction] = useState<TransactionDto | null>(null);
  const [infoNotes, setInfoNotes] = useState('');
  const [showInfoForm, setShowInfoForm] = useState(false);

  useEffect(() => {
    setTransaction(null);
    setShowInfoForm(false);
    setInfoNotes('');
  }, [documentId]);

  useEffect(() => {
    if (!documentId) return;
    void queryClient.invalidateQueries({ queryKey: ['document', documentId] });
    void queryClient.invalidateQueries({ queryKey: ['document-transactions', documentId] });
  }, [documentId, queryClient]);

  useEffect(() => {
    if (!documentId || isCompanyUser) return;
    if (!isAccountant && !isFirmAdmin) return;
    void documentsApi.recordReviewOpened(documentId).catch(() => undefined);
  }, [documentId, isAccountant, isFirmAdmin, isCompanyUser]);

  const docQuery = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => documentsApi.get(documentId),
    staleTime: 0,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === 'UPLOADED' || s === 'PROCESSING' ? 1500 : false;
    },
  });

  const txnQuery = useQuery({
    queryKey: ['document-transactions', documentId],
    queryFn: () => transactionsApi.list({ documentId, limit: 1 }),
    enabled: Boolean(documentId),
    staleTime: 0,
  });

  const companiesQuery = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
    enabled: isFirmAdmin,
  });

  const txn = transaction ?? txnQuery.data?.[0] ?? null;

  const review = useMutation({
    mutationFn: (body: ReviewActionRequest) => transactionsApi.review(txn!.id, body),
    onSuccess: (res, body) => {
      setTransaction(res);
      const label =
        body.action === 'APPROVE'
          ? 'Approved'
          : body.action === 'REJECT'
            ? 'Rejected'
            : 'Info requested';
      toast.success(label);
      if (body.action === 'APPROVE') {
        router.push(isFirmAdmin ? '/firm/transactions' : '/review');
      }
    },
    onError: (err) => toast.error('Review failed', { description: extractApiError(err) }),
  });

  const submitForReview = useMutation({
    mutationFn: () => transactionsApi.submitForReview(txn!.id),
    onSuccess: (res) => {
      setTransaction(res);
      toast.success('Submitted to accountant for review');
    },
    onError: (err) => toast.error('Submit failed', { description: extractApiError(err) }),
  });

  const doc = docQuery.data;
  const isProcessing = doc?.status === 'UPLOADED' || doc?.status === 'PROCESSING';
  const tone = txn ? STATUS_TONE[txn.status] : 'default';
  const assignedAccountant = useMemo(() => {
    if (!txn?.companyId || !companiesQuery.data) return null;
    const company = companiesQuery.data.find((c) => c.id === txn.companyId);
    const names = company?.assignedAccountants?.map((a) => a.name).filter(Boolean);
    return names?.length ? names.join(', ') : 'Unassigned';
  }, [txn?.companyId, companiesQuery.data]);

  const companyUnassigned = assignedAccountant === 'Unassigned';

  const escalated = useMemo(() => {
    if (!txn) return false;
    return isEscalatedForSupervision(txn, doc, { companyUnassigned });
  }, [txn, doc, companyUnassigned]);

  const firmSupervision = useMemo(() => {
    if (!txn || !isFirmAdmin) return null;
    return canFirmAdminReview(txn, doc, { companyUnassigned });
  }, [txn, doc, isFirmAdmin, companyUnassigned]);

  const canActAsAccountant =
    isAccountant &&
    txn &&
    txn.status !== 'APPROVED' &&
    txn.status !== 'REJECTED';

  const canActAsFirmAdmin = isFirmAdmin && Boolean(firmSupervision?.allowed);
  const showReviewActions = canActAsAccountant || canActAsFirmAdmin;

  const escalate = useMutation({
    mutationFn: () => transactionsApi.escalate(txn!.id),
    onSuccess: (res) => {
      setTransaction(res);
      toast.success('Escalated to Firm Admin for supervisory review');
      void queryClient.invalidateQueries({ queryKey: ['document-transactions', documentId] });
    },
    onError: (err) => toast.error('Escalation failed', { description: extractApiError(err) }),
  });

  const reExtract = useMutation({
    mutationFn: () => documentsApi.triggerExtract(documentId, 'manual re-extract'),
    onSuccess: () => {
      toast.success('AI re-extraction started');
      void queryClient.invalidateQueries({ queryKey: ['document', documentId] });
      void queryClient.invalidateQueries({ queryKey: ['document-transactions', documentId] });
    },
    onError: (err) => toast.error('Re-extract failed', { description: extractApiError(err) }),
  });

  const ownsDraft =
    isCompanyUser && txn?.companyId === user?.companyId && txn?.status !== 'APPROVED';

  return (
    <PageShell
      title={doc?.originalName ?? 'Reviewing document'}
      subtitle={
        txn
          ? `Vendor: ${txn.vendor ?? '—'} · Invoice #${txn.invoiceNumber ?? '—'}`
          : 'Loading…'
      }
      actions={
        <div className="flex items-center gap-2">
          {txn && escalated && (
            <Badge variant="warning" className="gap-1">
              <ShieldAlert className="h-3 w-3" />
              Escalated for supervisory review
            </Badge>
          )}
          {txn && <Badge variant={tone}>{txn.status.replace(/_/g, ' ')}</Badge>}
        </div>
      }
    >
      {/* Workflow pipeline tracker */}
      <div className="mb-4">
        <WorkflowPipeline document={doc ?? null} transaction={txn} />
      </div>
      {isFirmAdmin && (
        <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-sm font-medium text-foreground">Supervisory review</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Accountants own day-to-day processing. You can approve or reject only when an invoice
            is escalated (AI risk, anomalies, unassigned company) or after the assigned accountant
            has reviewed it.
            {assignedAccountant && (
              <>
                {' '}
                Primary owner:{' '}
                <span
                  className={
                    companyUnassigned
                      ? 'font-medium text-destructive'
                      : 'font-medium text-foreground'
                  }
                >
                  {assignedAccountant}
                </span>
                .
              </>
            )}
          </p>
          {!canActAsFirmAdmin && firmSupervision && (
            <p className="mt-2 text-xs text-warning">{firmSupervision.reason}</p>
          )}
        </div>
      )}
      <div className="grid min-h-[calc(100vh-9rem)] grid-cols-1 gap-4 lg:h-[calc(100vh-9rem)] lg:grid-cols-12">
        {/* LEFT — Document preview (stacked on small, ~42% on lg+) */}
        <Card className="h-[480px] overflow-hidden lg:col-span-5 lg:h-auto">
          <DocumentPreview document={doc ?? null} loading={docQuery.isLoading} />
        </Card>

        {/* RIGHT — AI extraction hero (full width on small, ~58% on lg+) */}
        <Card className="flex flex-col overflow-hidden lg:col-span-7">
          {isProcessing && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm font-medium">AI is extracting fields…</p>
              <p className="text-xs text-muted-foreground">
                This page will refresh automatically.
              </p>
            </div>
          )}
          {!isProcessing && doc && !txn && (
            <div className="space-y-3 p-5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
          {doc && txn && (
            <div className="flex h-full min-h-0 flex-col">
              {/* Hero — fits above the fold */}
              <div className="shrink-0 border-b border-border/60 p-4">
                <ExtractionHero document={doc} transaction={txn} />
              </div>

              {/* Quick reviewer-info prompt (compact, conditional) */}
              {showInfoForm && showReviewActions && (
                <div className="space-y-2 border-b border-warning/40 bg-warning/5 p-3">
                  <p className="text-xs font-medium">Message to company</p>
                  <textarea
                    value={infoNotes}
                    onChange={(e) => setInfoNotes(e.target.value)}
                    placeholder="e.g. Please re-upload a clearer copy with GSTIN visible"
                    rows={2}
                    className="w-full resize-none rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={!infoNotes.trim() || review.isPending}
                    onClick={() => {
                      review.mutate(
                        { action: 'REQUEST_INFO', notes: infoNotes.trim() },
                        {
                          onSuccess: () => {
                            setShowInfoForm(false);
                            setInfoNotes('');
                          },
                        },
                      );
                    }}
                  >
                    Send to company
                  </Button>
                </div>
              )}
              {doc.reviewerNotes && txn.status === 'NEEDS_INFO' && (
                <p className="border-b border-warning/40 bg-warning/5 px-4 py-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Action required: </span>
                  {doc.reviewerNotes}
                </p>
              )}

              {/* Scrollable secondary panel (edit form, comments, etc.) */}
              <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                <details className="group rounded-lg border border-border/60 bg-card/40">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                    <span>Edit fields & categorisation</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-5 border-t border-border/60 p-4">
                    {(isAccountant || isFirmAdmin) && (
                      <ReExtractToolbar
                        documentId={doc.id}
                        onUpdated={() => {
                          void queryClient.invalidateQueries({
                            queryKey: ['document', documentId],
                          });
                        }}
                      />
                    )}
                    <TransactionCategoryFields
                      document={doc}
                      transaction={txn}
                      readOnly={isCompanyUser}
                      onUpdated={(t) => setTransaction(t)}
                    />
                    <ExtractionFields
                      document={doc}
                      transaction={txn}
                      readOnly={isCompanyUser}
                      onUpdated={(t) => setTransaction(t)}
                    />
                  </div>
                </details>

                <details className="group mt-3 rounded-lg border border-border/60 bg-card/40">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                    <span>AI reasoning & field confidence</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/60 p-4">
                    <AiFieldInsights document={doc} />
                    {doc.anomalies && doc.anomalies.length > 0 && (
                      <div className="mt-3">
                        <AnomalyList anomalies={doc.anomalies} />
                      </div>
                    )}
                  </div>
                </details>

                <details className="group mt-3 rounded-lg border border-border/60 bg-card/40">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                    <span>Requests & clarifications</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/60 p-4">
                    <ClarificationPanel documentId={doc.id} transactionId={txn.id} />
                  </div>
                </details>

                <details className="group mt-3 rounded-lg border border-border/60 bg-card/40">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                    <span>Discussion</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/60 p-4">
                    <DocumentComments documentId={doc.id} />
                  </div>
                </details>

                <div className="mt-3">
                  <ExtractionPreview document={doc} transaction={txn} />
                </div>
              </div>
            </div>
          )}
        </Card>

      </div>

      {/* Sticky workflow action bar */}
      <WorkflowActionBar
        document={doc ?? null}
        transaction={txn}
        role={user?.role}
        busy={review.isPending || reExtract.isPending || escalate.isPending || submitForReview.isPending}
        ownsDraft={Boolean(ownsDraft)}
        canAccountantReview={Boolean(canActAsAccountant)}
        canFirmAdminReview={Boolean(canActAsFirmAdmin)}
        escalated={escalated}
        onBack={() => router.back()}
        onReExtract={() => reExtract.mutate()}
        onAddComment={
          isCompanyUser && ownsDraft
            ? () => {
                const el = window.document.getElementById('document-comments');
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            : undefined
        }
        onRespondClarification={
          isCompanyUser && ownsDraft && txn?.status === 'NEEDS_INFO'
            ? () => {
                const el = window.document.getElementById('document-comments');
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            : undefined
        }
        onSubmitForReview={
          isCompanyUser && ownsDraft && txn?.status === 'PENDING'
            ? () => submitForReview.mutate()
            : undefined
        }
        onRequestClarification={
          (canActAsAccountant || canActAsFirmAdmin) && txn
            ? () => setShowInfoForm((v) => !v)
            : undefined
        }
        onEscalate={
          isAccountant && txn && canActAsAccountant && !escalated
            ? () => escalate.mutate()
            : undefined
        }
        onReject={
          showReviewActions && txn
            ? () => review.mutate({ action: 'REJECT' })
            : undefined
        }
        onApprove={
          showReviewActions && txn
            ? () => review.mutate({ action: 'APPROVE' })
            : undefined
        }
      />
    </PageShell>
  );
}
