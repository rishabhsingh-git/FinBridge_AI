'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { TenantDto } from '@fin-bridge/types';

interface AiUsageModalProps {
  tenant: TenantDto | null;
  onClose: () => void;
}

const ENTITY_LABEL: Record<string, string> = {
  Document: 'Document extraction',
  Agreement: 'Agreement AI verify',
  Transaction: 'Transaction copilot',
  MISReport: 'MIS report generation',
};

const ENTITY_COLOR: Record<string, string> = {
  Document: 'bg-primary',
  Agreement: 'bg-violet-500',
  Transaction: 'bg-emerald-500',
  MISReport: 'bg-amber-500',
};

export function AiUsageModal({ tenant, onClose }: AiUsageModalProps) {
  const open = Boolean(tenant);
  const usage = tenant?.metrics?.aiUsage;
  const limit = usage?.limit ?? 0;
  const thisMonth = usage?.thisMonth ?? 0;
  const total = usage?.total ?? 0;
  const unlimited = limit === -1;
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((thisMonth / limit) * 100));
  const remaining = unlimited ? Infinity : Math.max(0, limit - thisMonth);
  const totalByEntity = usage?.byEntity.reduce((s, b) => s + b.count, 0) || 0;

  return (
    <AnimatePresence>
      {open && tenant && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/70 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', damping: 24, stiffness: 240 }}
            onClick={(e) => e.stopPropagation()}
            className="my-6 w-full max-w-2xl"
          >
            <Card className="border-border/70 shadow-2xl">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Sparkles className="h-5 w-5 text-primary" />
                    AI usage · {tenant.name}
                  </CardTitle>
                  <CardDescription>
                    Sourced from audit logs. Any feature that emits an EXTRACT event
                    automatically appears here.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Stat
                    label="This month"
                    value={thisMonth.toLocaleString('en-IN')}
                    hint={unlimited ? 'of unlimited' : `${pct}% of ${limit}`}
                  />
                  <Stat
                    label="All-time"
                    value={total.toLocaleString('en-IN')}
                    hint="across all features"
                  />
                  <Stat
                    label="Remaining this month"
                    value={unlimited ? '∞' : remaining.toLocaleString('en-IN')}
                    hint={unlimited ? '' : 'before plan limit'}
                  />
                </div>

                {!unlimited && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Plan utilisation</span>
                      <span className="font-semibold tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className={cn(
                          'h-full rounded-full',
                          pct >= 90
                            ? 'bg-destructive'
                            : pct >= 70
                              ? 'bg-warning'
                              : 'bg-primary',
                        )}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Breakdown by AI feature
                  </p>
                  {usage?.byEntity.length ? (
                    <div className="space-y-2">
                      {usage.byEntity.map((b) => {
                        const share = totalByEntity > 0 ? (b.count / totalByEntity) * 100 : 0;
                        return (
                          <div key={b.entity} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    'h-2 w-2 rounded-full',
                                    ENTITY_COLOR[b.entity] ?? 'bg-muted-foreground',
                                  )}
                                />
                                <span className="font-medium">
                                  {ENTITY_LABEL[b.entity] ?? b.entity}
                                </span>
                              </div>
                              <span className="tabular-nums text-muted-foreground">
                                {b.count} ({Math.round(share)}%)
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${share}%` }}
                                transition={{ duration: 0.5 }}
                                className={cn(
                                  'h-full rounded-full',
                                  ENTITY_COLOR[b.entity] ?? 'bg-muted-foreground',
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
                      No AI extractions recorded yet for this firm.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Recent extractions
                  </p>
                  {usage?.recent.length ? (
                    <div className="overflow-hidden rounded-lg border border-border/60">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-left font-medium">Type</th>
                            <th className="px-3 py-2 text-left font-medium">Reference</th>
                            <th className="px-3 py-2 text-left font-medium">By</th>
                            <th className="px-3 py-2 text-right font-medium">When</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {usage.recent.map((r) => (
                            <tr key={r.id} className="hover:bg-muted/20">
                              <td className="px-3 py-2">
                                <Badge variant="outline" className="text-[10px]">
                                  {ENTITY_LABEL[r.entity] ?? r.entity}
                                </Badge>
                              </td>
                              <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">
                                {r.entityId ? `${r.entityId.slice(0, 8)}…` : '—'}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground">
                                {r.actorName ?? 'system'}
                              </td>
                              <td className="px-3 py-2 text-right text-muted-foreground">
                                {new Date(r.createdAt).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
                      No recent activity.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
