'use client';

import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CircleDashed,
  CloudUpload,
  Eye,
  MessageCircleQuestion,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DocumentDto, TransactionDto } from '@fin-bridge/types';
import { cn } from '@/lib/utils';

interface WorkflowPipelineProps {
  document: DocumentDto | null | undefined;
  transaction: TransactionDto | null | undefined;
}

type StageKey = 'upload' | 'extract' | 'review' | 'clarify' | 'final';
type StageState = 'done' | 'active' | 'pending' | 'terminal-bad' | 'terminal-good';

interface StageInfo {
  key: StageKey;
  label: string;
  icon: LucideIcon;
}

const STAGES: StageInfo[] = [
  { key: 'upload', label: 'Upload', icon: CloudUpload },
  { key: 'extract', label: 'AI Extract', icon: Sparkles },
  { key: 'review', label: 'Review', icon: Eye },
  { key: 'clarify', label: 'Clarification', icon: MessageCircleQuestion },
  { key: 'final', label: 'Approved & Posted', icon: CheckCircle2 },
];

function deriveStates(
  document: DocumentDto | null | undefined,
  transaction: TransactionDto | null | undefined,
): Record<StageKey, StageState> {
  const docStatus = document?.status;
  const txnStatus = transaction?.status;

  const has = (s: StageState | undefined) => s ?? 'pending';
  const out: Record<StageKey, StageState> = {
    upload: 'pending',
    extract: 'pending',
    review: 'pending',
    clarify: 'pending',
    final: 'pending',
  };

  if (document) out.upload = 'done';

  if (docStatus === 'UPLOADED' || docStatus === 'PROCESSING') {
    out.extract = 'active';
  } else if (
    docStatus === 'EXTRACTED' ||
    docStatus === 'UNDER_REVIEW' ||
    docStatus === 'APPROVED' ||
    docStatus === 'REJECTED'
  ) {
    out.extract = 'done';
  } else if (docStatus === 'FAILED') {
    out.extract = 'terminal-bad';
  }

  if (txnStatus === 'PENDING') {
    out.review = 'active';
  } else if (txnStatus === 'UNDER_REVIEW') {
    out.review = 'active';
  } else if (txnStatus === 'NEEDS_INFO') {
    out.review = 'done';
    out.clarify = 'active';
  } else if (txnStatus === 'APPROVED') {
    out.review = 'done';
    out.clarify = 'done';
    out.final = 'terminal-good';
  } else if (txnStatus === 'REJECTED') {
    out.review = 'done';
    out.final = 'terminal-bad';
  }

  return Object.fromEntries(
    Object.entries(out).map(([k, v]) => [k, has(v)]),
  ) as Record<StageKey, StageState>;
}

const STATE_STYLES: Record<StageState, { ring: string; text: string; iconBg: string; iconColor: string }> = {
  done: {
    ring: 'border-success/60 bg-success/10',
    text: 'text-success',
    iconBg: 'bg-success/15',
    iconColor: 'text-success',
  },
  active: {
    ring: 'border-primary bg-primary/10 shadow-[0_0_0_3px_hsl(var(--primary)/0.18)]',
    text: 'text-primary',
    iconBg: 'bg-primary/20',
    iconColor: 'text-primary',
  },
  pending: {
    ring: 'border-border/60 bg-card/40',
    text: 'text-muted-foreground',
    iconBg: 'bg-muted/40',
    iconColor: 'text-muted-foreground',
  },
  'terminal-good': {
    ring: 'border-success bg-success/15 shadow-[0_0_0_3px_hsl(var(--success)/0.18)]',
    text: 'text-success',
    iconBg: 'bg-success/20',
    iconColor: 'text-success',
  },
  'terminal-bad': {
    ring: 'border-destructive bg-destructive/15 shadow-[0_0_0_3px_hsl(var(--destructive)/0.18)]',
    text: 'text-destructive',
    iconBg: 'bg-destructive/20',
    iconColor: 'text-destructive',
  },
};

export function WorkflowPipeline({ document, transaction }: WorkflowPipelineProps) {
  const states = deriveStates(document, transaction);

  return (
    <div className="rounded-xl border border-border/60 bg-card/40 p-3">
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin">
        {STAGES.map((stage, idx) => {
          const state = states[stage.key];
          const style = STATE_STYLES[state];
          const Icon =
            state === 'terminal-bad' ? XCircle : state === 'done' ? CheckCircle2 : stage.icon;
          return (
            <div key={stage.key} className="flex shrink-0 items-center gap-1">
              <motion.div
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-all',
                  style.ring,
                )}
              >
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
                    style.iconBg,
                  )}
                >
                  {state === 'active' ? (
                    <motion.span
                      animate={{ scale: [1, 1.15, 1] }}
                      transition={{ duration: 1.6, repeat: Infinity }}
                      className="flex h-full w-full items-center justify-center"
                    >
                      <Icon className={cn('h-3.5 w-3.5', style.iconColor)} />
                    </motion.span>
                  ) : state === 'pending' ? (
                    <CircleDashed className={cn('h-3.5 w-3.5', style.iconColor)} />
                  ) : (
                    <Icon className={cn('h-3.5 w-3.5', style.iconColor)} />
                  )}
                </span>
                <span className={cn('text-xs font-semibold tracking-tight', style.text)}>
                  {stage.label}
                </span>
              </motion.div>
              {idx < STAGES.length - 1 && (
                <span
                  className={cn(
                    'h-px w-4 shrink-0',
                    state === 'done' || state === 'terminal-good' || state === 'terminal-bad'
                      ? 'bg-success/50'
                      : 'bg-border/60',
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
