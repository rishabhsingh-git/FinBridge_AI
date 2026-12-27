'use client';

import { Infinity as InfinityIcon, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AiUsageDonutProps {
  thisMonth: number;
  total: number;
  limit: number; // -1 = unlimited
  size?: number;
  onClick?: () => void;
}

/**
 * Small SVG donut showing AI extraction usage this month against the plan's
 * monthly limit. Click to open the full breakdown modal.
 */
export function AiUsageDonut({
  thisMonth,
  total,
  limit,
  size = 40,
  onClick,
}: AiUsageDonutProps) {
  const unlimited = limit === -1;
  const stroke = Math.max(3, Math.round(size / 10));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = unlimited ? 0 : limit > 0 ? Math.min(1, thisMonth / limit) : 0;
  const offset = c * (1 - pct);
  const ringColor =
    pct >= 0.9
      ? 'stroke-destructive'
      : pct >= 0.7
        ? 'stroke-warning'
        : 'stroke-primary';

  const tooltip = unlimited
    ? `${thisMonth} extractions this month · unlimited`
    : `${thisMonth} / ${limit} extractions this month`;

  const Content = (
    <div className="flex items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            className="stroke-muted"
          />
          {!unlimited && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
              className={cn('transition-all duration-500', ringColor)}
            />
          )}
          {unlimited && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              className="stroke-primary/40"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          {unlimited ? (
            <InfinityIcon className="h-3.5 w-3.5 text-primary" />
          ) : (
            <Sparkles className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
      </div>
      <div className="text-left text-xs leading-tight">
        <p className="font-semibold tabular-nums">
          {thisMonth}
          <span className="text-muted-foreground">
            {unlimited ? ' / ∞' : ` / ${limit}`}
          </span>
        </p>
        <p className="text-[10px] text-muted-foreground">
          {total} total
        </p>
      </div>
    </div>
  );

  if (!onClick) {
    return <div title={tooltip}>{Content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={tooltip}
      className="rounded-md p-1 transition-colors hover:bg-accent/60"
    >
      {Content}
    </button>
  );
}
