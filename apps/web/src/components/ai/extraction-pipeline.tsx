'use client';

import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  CircleAlert,
  CloudUpload,
  FileSearch,
  Loader2,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type PipelineStage =
  | 'uploading'
  | 'fetching'
  | 'vision'
  | 'extracting'
  | 'validating'
  | 'categorizing'
  | 'done'
  | 'failed';

interface StageDef {
  key: PipelineStage;
  label: string;
  hint: string;
  icon: LucideIcon;
}

const STAGES: StageDef[] = [
  { key: 'uploading', label: 'Upload', hint: 'Securing the document', icon: CloudUpload },
  { key: 'fetching', label: 'Fetch', hint: 'Reading from storage', icon: FileSearch },
  { key: 'vision', label: 'Vision OCR', hint: 'GPT-4o reads the invoice', icon: ScanLine },
  { key: 'extracting', label: 'Structured extract', hint: 'Schema-validated JSON', icon: Sparkles },
  { key: 'validating', label: 'Validate', hint: 'Math, GSTIN, fields', icon: ShieldCheck },
  { key: 'categorizing', label: 'Categorize', hint: 'Match to payment head', icon: Tag },
];

const STAGE_ORDER: PipelineStage[] = [
  'uploading',
  'fetching',
  'vision',
  'extracting',
  'validating',
  'categorizing',
  'done',
];

function stageIndex(s: PipelineStage): number {
  if (s === 'failed') return -1;
  return STAGE_ORDER.indexOf(s);
}

interface ExtractionPipelineProps {
  stage: PipelineStage;
  uploadPct?: number;
  fileName?: string;
  errorMessage?: string;
}

export function ExtractionPipeline({
  stage,
  uploadPct = 0,
  fileName,
  errorMessage,
}: ExtractionPipelineProps) {
  const current = stageIndex(stage);
  const isFailed = stage === 'failed';
  const isDone = stage === 'done';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <p className="truncate text-sm font-medium">
            AI extraction pipeline {fileName ? `· ${fileName}` : ''}
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          {isDone ? 'Complete' : isFailed ? 'Failed' : 'Running…'}
        </div>
      </div>

      <div className="relative">
        <div className="absolute left-4 top-0 h-full w-px bg-border/60" />
        <ul className="space-y-3">
          {STAGES.map((s, i) => {
            const state =
              isFailed && i === Math.max(0, current)
                ? 'failed'
                : i < current || isDone
                  ? 'done'
                  : i === current
                    ? 'active'
                    : 'pending';
            const Icon = state === 'failed' ? CircleAlert : state === 'done' ? Check : s.icon;
            return (
              <li key={s.key} className="relative flex items-start gap-3">
                <div
                  className={cn(
                    'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all',
                    state === 'done' &&
                      'border-success bg-success/10 text-success shadow-[0_0_0_4px_hsl(var(--success)/0.08)]',
                    state === 'active' &&
                      'border-primary bg-primary/10 text-primary shadow-[0_0_0_4px_hsl(var(--primary)/0.12)]',
                    state === 'failed' &&
                      'border-destructive bg-destructive/10 text-destructive',
                    state === 'pending' && 'border-border/60 bg-card text-muted-foreground',
                  )}
                >
                  {state === 'active' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                  {state === 'active' && (
                    <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-primary/30" />
                  )}
                </div>
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex items-baseline gap-2">
                    <p
                      className={cn(
                        'text-sm font-medium',
                        state === 'pending' ? 'text-muted-foreground' : 'text-foreground',
                      )}
                    >
                      {s.label}
                    </p>
                    {s.key === 'uploading' && state === 'active' && uploadPct > 0 && (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {uploadPct}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{s.hint}</p>
                  {s.key === 'uploading' && state === 'active' && (
                    <div className="mt-1.5 h-1 w-48 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className="h-full rounded-full bg-primary"
                        initial={{ width: 0 }}
                        animate={{ width: `${uploadPct}%` }}
                        transition={{ duration: 0.2 }}
                      />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <AnimatePresence>
        {isFailed && errorMessage && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <CircleAlert className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
