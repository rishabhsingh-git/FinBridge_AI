'use client';

import { cn } from '@/lib/utils';

interface ConfidencePillProps {
  confidence?: number | null;
  className?: string;
}

export function ConfidencePill({ confidence, className }: ConfidencePillProps) {
  if (confidence == null) return null;
  const pct = Math.round(confidence * 100);
  const tone =
    confidence >= 0.9
      ? 'bg-success/15 text-success'
      : confidence >= 0.75
        ? 'bg-warning/15 text-warning'
        : 'bg-destructive/15 text-destructive';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums',
        tone,
        className,
      )}
      title={`AI confidence ${pct}%`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {pct}%
    </span>
  );
}
