'use client';

import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MessageCircleQuestion,
  MessageSquarePlus,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { DocumentDto, TransactionDto, UserRole } from '@fin-bridge/types';
import { cn } from '@/lib/utils';

interface WorkflowActionBarProps {
  document: DocumentDto | null | undefined;
  transaction: TransactionDto | null | undefined;
  role: UserRole | undefined;
  busy?: boolean;
  /** Company-side user owns this draft (uploader OR within company scope). */
  ownsDraft?: boolean;
  /** Accountant action eligibility. */
  canAccountantReview?: boolean;
  /** Firm-admin supervisory action eligibility. */
  canFirmAdminReview?: boolean;
  /** Whether the txn is currently escalated (changes labels). */
  escalated?: boolean;
  onBack: () => void;
  onReExtract?: () => void;
  onAddComment?: () => void;
  onRespondClarification?: () => void;
  onSubmitForReview?: () => void;
  onRequestClarification?: () => void;
  onEscalate?: () => void;
  onReject?: () => void;
  onApprove?: () => void;
}

const STATUS_TONE: Record<string, { label: string; tone: 'default' | 'warning' | 'success' | 'destructive' }> = {
  PENDING: { label: 'Draft', tone: 'default' },
  UNDER_REVIEW: { label: 'Under Review', tone: 'warning' },
  NEEDS_INFO: { label: 'Clarification Requested', tone: 'warning' },
  APPROVED: { label: 'Approved & Posted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'destructive' },
};

export function WorkflowActionBar({
  document,
  transaction,
  role,
  busy,
  ownsDraft,
  canAccountantReview,
  canFirmAdminReview,
  escalated,
  onBack,
  onReExtract,
  onAddComment,
  onRespondClarification,
  onSubmitForReview,
  onRequestClarification,
  onEscalate,
  onReject,
  onApprove,
}: WorkflowActionBarProps) {
  if (!document) return null;

  const status = transaction?.status;
  const statusMeta = status ? STATUS_TONE[status] : null;

  const isCompanyUser = role === 'COMPANY_ADMIN' || role === 'COMPANY_USER';
  const isAccountant = role === 'ACCOUNTANT';
  const isFirmAdmin = role === 'FIRM_ADMIN';

  // Company users CANNOT edit accounting fields — they can only comment,
  // ask for re-extraction, or respond to clarification.
  const showCompanyComment = isCompanyUser && ownsDraft;
  const showCompanyRespond =
    isCompanyUser && ownsDraft && status === 'NEEDS_INFO';

  // Accountants / firm admins (when allowed) see Approve/Reject/Clarify
  const showReviewerActions =
    (isAccountant && canAccountantReview) || (isFirmAdmin && canFirmAdminReview);

  // Re-extract is allowed for review-side roles + company user (request only)
  const showReExtract = isAccountant || isFirmAdmin || (isCompanyUser && ownsDraft);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="sticky bottom-0 z-40 mt-4 rounded-xl border border-border/70 bg-card/95 p-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.4)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={onBack} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" /> Back to Upload
        </Button>

        {statusMeta && (
          <Badge variant={statusMeta.tone} className="gap-1 text-[10px] uppercase tracking-wider">
            {statusMeta.label}
          </Badge>
        )}

        {escalated && (
          <Badge variant="warning" className="text-[10px] uppercase tracking-wider">
            Escalated
          </Badge>
        )}

        <div className="flex-1" />

        {/* Center cluster — neutral actions both sides may see */}
        {showReExtract && onReExtract && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={onReExtract}
            className="gap-1.5"
            title="Re-run AI extraction"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Re-extract
          </Button>
        )}

        {/* Company-user actions — comment + respond to clarification only */}
        {showCompanyComment && onAddComment && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={onAddComment}
            className="gap-1.5"
            title="Add a note for your accountant"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" /> Add Comment
          </Button>
        )}
        {showCompanyRespond && onRespondClarification && (
          <Button
            size="sm"
            disabled={busy}
            onClick={onRespondClarification}
            className="gap-1.5"
            title="Respond to accountant's clarification request"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MessageCircleQuestion className="h-3.5 w-3.5" />
            )}
            Respond to Clarification
          </Button>
        )}

        {/* Company user submit for review — after extraction confirmed */}
        {isCompanyUser && ownsDraft && status === 'PENDING' && onSubmitForReview && (
          <Button
            size="sm"
            disabled={busy}
            onClick={onSubmitForReview}
            className="gap-1.5"
            title="Submit to accountant for review"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Submit for Review
          </Button>
        )}

        {/* Accountant / firm-admin actions */}
        {showReviewerActions && (
          <>
            {isAccountant && !escalated && onEscalate && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={onEscalate}
                className="gap-1.5"
                title="Send to Firm Admin for supervisory input"
              >
                <ArrowUpRight className="h-3.5 w-3.5" /> Escalate
              </Button>
            )}
            {onRequestClarification && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={onRequestClarification}
                className="gap-1.5"
              >
                <MessageCircleQuestion className="h-3.5 w-3.5" /> Request Clarification
              </Button>
            )}
            {onReject && (
              <Button
                size="sm"
                variant="destructive"
                disabled={busy}
                onClick={onReject}
                className="gap-1.5"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </Button>
            )}
            {onApprove && (
              <Button
                size="sm"
                variant="success"
                disabled={busy}
                onClick={onApprove}
                className="gap-1.5"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {isFirmAdmin ? 'Override Approve' : 'Approve & Post'}
              </Button>
            )}
          </>
        )}
      </div>

      {/* Tiny helper line shows what stage the document is in and who owns it next */}
      {transaction && (
        <p className={cn('mt-2 text-[10px] text-muted-foreground')}>
          {status === 'PENDING' &&
            'AI extraction complete. Review the extracted fields and submit when ready.'}
          {status === 'UNDER_REVIEW' &&
            'Owner: accountant. Accountant edits fields, classifies, and approves.'}
          {status === 'NEEDS_INFO' &&
            'Owner: company user. Please respond to clarification or upload a clearer document.'}
          {status === 'APPROVED' &&
            'Posted to the ledger. Audit trail locked.'}
          {status === 'REJECTED' && 'Workflow ended. Audit trail preserved.'}
        </p>
      )}
    </motion.div>
  );
}
