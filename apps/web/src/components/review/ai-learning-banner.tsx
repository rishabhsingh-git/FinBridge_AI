'use client';

import { Brain, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function AiLearningBanner({
  vendor,
  headName,
  subHeadName,
  onDismiss,
}: {
  vendor: string;
  headName: string;
  subHeadName?: string | null;
  onDismiss: () => void;
}) {
  const classification = subHeadName ? `${headName} → ${subHeadName}` : headName;

  return (
    <div className="rounded-lg border border-primary/30 bg-gradient-to-br from-primary/10 to-transparent p-3">
      <div className="flex items-start gap-2">
        <Brain className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">AI learning from your correction</p>
            <Badge variant="default" className="gap-1 text-[10px]">
              <Sparkles className="h-3 w-3" /> Pattern saved
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            FinBridge noticed you classified <span className="font-medium text-foreground">{vendor}</span>{' '}
            as <span className="font-medium text-foreground">{classification}</span>. Future invoices
            from this vendor will auto-map with higher confidence.
          </p>
          <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={onDismiss}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
}
