'use client';

import type { CompanyAiInsight } from '@fin-bridge/types';
import { AlertTriangle, CheckCircle2, Sparkles, TrendingUp, Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const ICON: Record<CompanyAiInsight['kind'], typeof Sparkles> = {
  SPEND: Wallet,
  RISK: AlertTriangle,
  ACCURACY: CheckCircle2,
  ACTION: AlertTriangle,
  VENDOR: TrendingUp,
};

export function CompanyAiInsights({ insights }: { insights: CompanyAiInsight[] }) {
  if (!insights.length) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold uppercase tracking-wider">AI Insights</h2>
      </div>
      <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
        {insights.map((insight) => {
          const Icon = ICON[insight.kind] ?? Sparkles;
          return (
            <div
              key={insight.id}
              className={cn(
                'rounded-lg border p-3',
                'border-border/60',
                insight.severity === 'warning' && 'border-warning/40 bg-warning/5',
                insight.severity === 'success' && 'border-success/30 bg-success/5',
              )}
            >
              <div className="flex items-start gap-2">
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 mt-1',
                    insight.severity === 'warning'
                      ? 'text-warning'
                      : insight.severity === 'success'
                        ? 'text-success'
                        : 'text-primary',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold leading-tight">
                    {insight.title}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground mt-1.5">
                    {insight.message}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
