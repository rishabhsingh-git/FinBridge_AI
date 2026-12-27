'use client';

import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  delta?: { value: string; direction: 'up' | 'down'; tone?: 'positive' | 'negative' };
  icon?: LucideIcon;
  hint?: string;
  index?: number;
}

export function StatCard({ label, value, delta, icon: Icon, hint, index = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
    >
      <Card className="relative overflow-hidden p-5">
        <div className="absolute right-4 top-4 rounded-lg bg-primary/10 p-2 text-primary">
          {Icon && <Icon className="h-4 w-4" />}
        </div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </p>
        <div className="mt-2 flex items-center gap-2 text-xs">
          {delta && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
                delta.direction === 'up'
                  ? delta.tone === 'negative'
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-success/10 text-success'
                  : delta.tone === 'positive'
                    ? 'bg-success/10 text-success'
                    : 'bg-destructive/10 text-destructive',
              )}
            >
              {delta.direction === 'up' ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {delta.value}
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      </Card>
    </motion.div>
  );
}
