'use client';

import { CircleAlert, ShieldAlert, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type Anomaly = { type: string; severity: string; message: string; field?: string };

interface AnomalyListProps {
  anomalies?: Anomaly[] | null;
}

const SEVERITY_TONE: Record<string, { bg: string; text: string; Icon: any }> = {
  LOW: { bg: 'bg-warning/10 border-warning/30', text: 'text-warning', Icon: TriangleAlert },
  MEDIUM: { bg: 'bg-warning/15 border-warning/40', text: 'text-warning', Icon: ShieldAlert },
  HIGH: {
    bg: 'bg-destructive/10 border-destructive/40',
    text: 'text-destructive',
    Icon: CircleAlert,
  },
};

export function AnomalyList({ anomalies }: AnomalyListProps) {
  if (!anomalies?.length) return null;
  return (
    <div className="space-y-2">
      {anomalies.map((a, i) => {
        const tone = SEVERITY_TONE[a.severity] ?? SEVERITY_TONE.LOW;
        const Icon = tone.Icon;
        return (
          <div
            key={i}
            className={cn(
              'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
              tone.bg,
              tone.text,
            )}
          >
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">
                {a.type.replace(/_/g, ' ')}{' '}
                {a.field && (
                  <span className="font-normal opacity-70">· {a.field}</span>
                )}
              </p>
              <p className="opacity-90">{a.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
