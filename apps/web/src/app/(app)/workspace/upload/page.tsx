'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, FileText, Sparkles, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import type { DocumentDto, DocumentType } from '@fin-bridge/types';
import { PageShell } from '@/components/app/page-shell';
import {
  ExtractionPipeline,
  type PipelineStage,
} from '@/components/ai/extraction-pipeline';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { documentsApi } from '@/lib/documents-api';
import { useAuthStore } from '@/lib/auth-store';
import { extractApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { ExtractionPreview } from '@/components/review/extraction-preview';
import { transactionsApi } from '@/lib/transactions-api';
import { useQuery } from '@tanstack/react-query';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,image/png,image/jpeg,application/pdf';
const MAX_SIZE_MB = 20;

interface UploadItem {
  id: string;
  file: File;
  type: DocumentType;
  stage: PipelineStage;
  uploadPct: number;
  documentId?: string;
  result?: DocumentDto;
  error?: string;
}

export default function UploadPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const startExtractionPolling = useCallback(
    (uploadId: string, documentId: string) => {
      let cancelled = false;
      const STAGE_FOR_STATUS: Record<string, PipelineStage> = {
        UPLOADED: 'fetching',
        PROCESSING: 'vision',
        EXTRACTED: 'done',
        UNDER_REVIEW: 'done',
        APPROVED: 'done',
        REJECTED: 'done',
        FAILED: 'failed',
      };

      const tick = async () => {
        try {
          const doc = await documentsApi.get(documentId);
          if (cancelled) return;
          const nextStage = STAGE_FOR_STATUS[doc.status] ?? 'extracting';
          setItems((prev) =>
            prev.map((it) =>
              it.id === uploadId
                ? {
                    ...it,
                    stage: nextStage,
                    result: doc,
                    error: doc.status === 'FAILED' ? 'Extraction failed' : undefined,
                  }
                : it,
            ),
          );
          if (doc.status === 'EXTRACTED' || doc.status === 'UNDER_REVIEW') {
            return;
          }
          if (doc.status === 'FAILED') return;
          setTimeout(tick, 900);
        } catch {
          if (cancelled) return;
          setTimeout(tick, 1800);
        }
      };

      tick();
      return () => {
        cancelled = true;
      };
    },
    [],
  );

  const animateStages = useCallback(
    (uploadId: string) => {
      const stages: PipelineStage[] = ['vision', 'extracting', 'validating', 'categorizing'];
      stages.forEach((s, i) => {
        setTimeout(() => {
          setItems((prev) =>
            prev.map((it) =>
              it.id === uploadId && it.stage !== 'done' && it.stage !== 'failed'
                ? { ...it, stage: s }
                : it,
            ),
          );
        }, 600 + i * 1100);
      });
    },
    [],
  );

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!user?.companyId) {
        toast.error('No company on this user — upload requires a company context');
        return;
      }
      const arr = Array.from(files);
      const accepted = arr.filter((f) => {
        if (f.size > MAX_SIZE_MB * 1024 * 1024) {
          toast.error(`${f.name} exceeds ${MAX_SIZE_MB}MB`);
          return false;
        }
        return true;
      });
      if (!accepted.length) return;

      const fresh: UploadItem[] = accepted.map((f) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        type: 'INVOICE',
        stage: 'uploading',
        uploadPct: 0,
      }));
      setItems((prev) => [...fresh, ...prev]);

      for (const item of fresh) {
        try {
          const doc = await documentsApi.upload({
            file: item.file,
            companyId: user.companyId!,
            type: item.type,
            onUploadProgress: (pct) => {
              setItems((prev) =>
                prev.map((it) => (it.id === item.id ? { ...it, uploadPct: pct } : it)),
              );
            },
          });
          setItems((prev) =>
            prev.map((it) =>
              it.id === item.id
                ? { ...it, documentId: doc.id, stage: 'fetching', uploadPct: 100, result: doc }
                : it,
            ),
          );
          animateStages(item.id);
          startExtractionPolling(item.id, doc.id);
        } catch (err) {
          const msg = extractApiError(err);
          setItems((prev) =>
            prev.map((it) =>
              it.id === item.id ? { ...it, stage: 'failed', error: msg } : it,
            ),
          );
          toast.error(`Upload failed: ${item.file.name}`, { description: msg });
        }
      }
    },
    [user?.companyId, animateStages, startExtractionPolling],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) handleFiles(e.target.files);
    e.target.value = '';
  };

  return (
    <PageShell
      title="Upload documents"
      subtitle="Drop invoices, bank statements, or receipts. AI extraction starts automatically."
    >
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <DropZone
            isDragging={isDragging}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          />
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            onChange={onPick}
            className="hidden"
          />

          <div className="mt-4 grid grid-cols-3 gap-3 text-xs text-muted-foreground">
            <CapabilityChip icon={Sparkles} label="GPT-4o vision OCR" />
            <CapabilityChip icon={CheckCircle2} label="Confidence-scored fields" />
            <CapabilityChip icon={FileText} label="Auto-creates transactions" />
          </div>
        </div>

        <div className="lg:col-span-2">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Active uploads</CardTitle>
              <CardDescription>
                {items.length === 0
                  ? 'Your queue is empty.'
                  : `${items.length} document${items.length === 1 ? '' : 's'} in flight.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.length === 0 && <EmptyState />}
              {items.map((item) => (
                <UploadCard
                  key={item.id}
                  item={item}
                  onOpen={() =>
                    item.documentId && router.push(`/review/${item.documentId}`)
                  }
                  onDismiss={() =>
                    setItems((prev) => prev.filter((it) => it.id !== item.id))
                  }
                />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

function DropZone({
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
}: {
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      className={cn(
        'group relative flex aspect-[5/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition-all',
        isDragging
          ? 'border-primary bg-primary/10'
          : 'border-border/60 bg-card/40 hover:border-primary/60 hover:bg-card/60',
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-30">
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-3xl" />
      </div>

      <motion.div
        animate={isDragging ? { y: -4, scale: 1.05 } : { y: 0, scale: 1 }}
        className="relative z-10 flex flex-col items-center gap-4"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30">
          <UploadCloud className="h-7 w-7" />
        </div>
        <div className="text-center">
          <p className="text-base font-semibold text-foreground">
            Drop invoices, bank statements, or receipts here
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            or click to browse · PDF, PNG, JPG up to {MAX_SIZE_MB}MB
          </p>
        </div>
        <Badge variant="default" className="gap-1">
          <Sparkles className="h-3 w-3" /> AI extraction runs automatically
        </Badge>
      </motion.div>
    </button>
  );
}

function CapabilityChip({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/40 px-3 py-2">
      <Icon className="h-3.5 w-3.5 text-primary" />
      <span>{label}</span>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/60 px-6 py-10 text-center">
      <FileText className="h-8 w-8 text-muted-foreground/60" />
      <p className="text-sm font-medium text-foreground">No uploads yet</p>
      <p className="text-xs text-muted-foreground">
        Drop a file on the left to see the AI pipeline run live.
      </p>
    </div>
  );
}

function UploadCard({
  item,
  onOpen,
  onDismiss,
}: {
  item: UploadItem;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const isDone = item.stage === 'done' && item.result?.status === 'EXTRACTED';
  const isFailed = item.stage === 'failed';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-border/60 bg-card/40 p-4"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{item.file.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {(item.file.size / 1024).toFixed(0)} KB ·{' '}
            {item.result?.status ?? item.stage.toUpperCase()}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ExtractionPipeline
        stage={item.stage}
        uploadPct={item.uploadPct}
        errorMessage={item.error}
      />

      {(isDone || isFailed) && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          {isDone && item.result?.confidenceScore != null && (
            <Badge variant={item.result.confidenceScore >= 0.85 ? 'success' : 'warning'}>
              {Math.round((item.result.confidenceScore ?? 0) * 100)}% confidence
            </Badge>
          )}
          {isFailed && <Badge variant="destructive">Failed</Badge>}
          {isDone && (
            <Button size="sm" onClick={onOpen}>
              View extraction →
            </Button>
          )}
        </div>
      )}
      {isDone && item.result && item.documentId && (
        <UploadExtractionSummary documentId={item.documentId} document={item.result} />
      )}
    </motion.div>
  );
}

function UploadExtractionSummary({
  documentId,
  document,
}: {
  documentId: string;
  document: DocumentDto;
}) {
  const { data: txns } = useQuery({
    queryKey: ['document-transactions', documentId],
    queryFn: () => transactionsApi.list({ documentId, limit: 1 }),
    enabled: Boolean(documentId),
  });
  const txn = txns?.[0];
  return (
    <div className="mt-3">
      <ExtractionPreview document={document} transaction={txn} />
    </div>
  );
}
