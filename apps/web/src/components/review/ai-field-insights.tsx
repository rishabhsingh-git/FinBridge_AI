'use client';

import { ChevronDown, Sparkles } from 'lucide-react';
import type { DocumentDto } from '@fin-bridge/types';
import type { FieldAiInsight } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { ConfidencePill } from './confidence-pill';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const SEVERITY: Record<string, string> = {
  high: 'border-destructive/40 bg-destructive/10',
  medium: 'border-warning/40 bg-warning/10',
  low: 'border-border/60 bg-muted/20',
};

export function AiFieldInsights({ document }: { document: DocumentDto }) {
  const meta = document.aiMeta as {
    fieldExplanations?: FieldAiInsight[];
    reasoning?: string;
  } | null;
  const insights = meta?.fieldExplanations ?? [];
  const [open, setOpen] = useState(true);

  if (!insights.length && !meta?.reasoning) return null;

  return (
    <div className="space-y-2 rounded-lg border border-primary/25 bg-primary/5 p-3">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">AI reasoning &amp; field confidence</h3>
        </div>
        <ChevronDown className={cn('h-4 w-4 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-2">
          {meta?.reasoning && (
            <p className="text-xs leading-relaxed text-muted-foreground">{meta.reasoning}</p>
          )}
          {insights.map((ins) => (
            <div
              key={ins.field}
              className={cn('rounded-md border p-2.5 text-xs', SEVERITY[ins.severity])}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{ins.label}</span>
                <ConfidencePill confidence={ins.confidence} />
              </div>
              <p className="mt-1.5">
                <span className="font-medium text-foreground">Why flagged: </span>
                {ins.why}
              </p>
              <p className="mt-1 text-muted-foreground">
                <span className="font-medium text-foreground">Suggested action: </span>
                {ins.suggestedAction}
              </p>
              {ins.suggestedValue && (
                <Badge variant="outline" className="mt-2 text-[10px]">
                  Hint: {ins.suggestedValue}
                </Badge>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
