'use client';

import { motion } from 'framer-motion';
import {
  Check,
  CircleDot,
  FileEdit,
  FileText,
  LogIn,
  LogOut,
  Pencil,
  Send,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AuditLogDto } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { initials } from '@/lib/utils';

const ACTION_META: Record<
  string,
  { Icon: LucideIcon; label: string; tone: string }
> = {
  CREATE: { Icon: CircleDot, label: 'Created', tone: 'text-primary' },
  UPDATE: { Icon: Pencil, label: 'Updated', tone: 'text-primary' },
  DELETE: { Icon: Trash2, label: 'Deleted', tone: 'text-destructive' },
  LOGIN: { Icon: LogIn, label: 'Signed in', tone: 'text-muted-foreground' },
  LOGOUT: { Icon: LogOut, label: 'Signed out', tone: 'text-muted-foreground' },
  UPLOAD: { Icon: UploadCloud, label: 'Uploaded', tone: 'text-primary' },
  EXTRACT: { Icon: FileEdit, label: 'AI extracted', tone: 'text-primary' },
  APPROVE: { Icon: Check, label: 'Approved', tone: 'text-success' },
  REJECT: { Icon: X, label: 'Rejected', tone: 'text-destructive' },
  PUBLISH: { Icon: Send, label: 'Published', tone: 'text-success' },
  SUBSCRIBE: { Icon: Check, label: 'Subscribed', tone: 'text-success' },
  CANCEL: { Icon: X, label: 'Cancelled subscription', tone: 'text-destructive' },
};

interface AuditTimelineProps {
  rows: AuditLogDto[];
}

function relativeTime(iso: string): string {
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function AuditTimeline({ rows }: AuditTimelineProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center">
        <FileText className="h-10 w-10 text-muted-foreground/60" />
        <p className="text-sm font-medium">No audit events yet</p>
        <p className="text-xs text-muted-foreground">
          Activity across the system will appear here.
        </p>
      </div>
    );
  }
  return (
    <ol className="relative ml-3 space-y-2 border-l border-border/60 pl-6">
      {rows.map((r, i) => {
        const meta = ACTION_META[r.action] ?? {
          Icon: CircleDot,
          label: r.action,
          tone: 'text-muted-foreground',
        };
        const Icon = meta.Icon;
        return (
          <motion.li
            key={r.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, delay: Math.min(i * 0.02, 0.4) }}
            className="relative"
          >
            <span
              className={`absolute -left-[33px] top-2 flex h-5 w-5 items-center justify-center rounded-full border border-border/70 bg-background ${meta.tone}`}
            >
              <Icon className="h-3 w-3" />
            </span>
            <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
                {r.actorName ? initials(r.actorName) : 'SYS'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">
                  <span className="font-medium">
                    {r.actorName ?? 'System'}
                  </span>{' '}
                  <span className={meta.tone}>{meta.label.toLowerCase()}</span>{' '}
                  <span className="text-muted-foreground">
                    {r.entity}
                    {r.entityId && (
                      <span className="font-mono text-[10px]"> · {r.entityId.slice(0, 8)}</span>
                    )}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {relativeTime(r.createdAt)}
                  {r.ipAddress && ` · ${r.ipAddress}`}
                </p>
              </div>
              <Badge variant="outline" className="text-[10px]">
                {r.entity}
              </Badge>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
