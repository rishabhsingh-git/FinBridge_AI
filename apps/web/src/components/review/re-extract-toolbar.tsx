'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { documentsApi } from '@/lib/documents-api';
import { extractApiError } from '@/lib/api-client';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function ReExtractToolbar({
  documentId,
  onUpdated,
}: {
  documentId: string;
  onUpdated?: () => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState('Improved scan / clearer copy');

  const retry = useMutation({
    mutationFn: () => documentsApi.triggerExtract(documentId, reason),
    onSuccess: () => {
      toast.success('Re-extraction started — previous version saved in history');
      void qc.invalidateQueries({ queryKey: ['document', documentId] });
      void qc.invalidateQueries({ queryKey: ['document-timeline', documentId] });
      void qc.invalidateQueries({ queryKey: ['document-transactions', documentId] });
      onUpdated?.();
    },
    onError: (e) => toast.error(extractApiError(e)),
  });

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
      <div className="min-w-[200px] flex-1">
        <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Re-run AI extraction
        </label>
        <input
          className="mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        disabled={retry.isPending}
        onClick={() => retry.mutate()}
      >
        <RefreshCw className={cn('h-3.5 w-3.5', retry.isPending && 'animate-spin')} />
        Re-extract
      </Button>
    </div>
  );
}
