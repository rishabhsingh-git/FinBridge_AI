'use client';

import { useQuery } from '@tanstack/react-query';
import { Bot, Clock } from 'lucide-react';
import type { DocumentTimelineEvent } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { documentsApi } from '@/lib/documents-api';
import { formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';

const ACTOR_COLORS: Record<string, string> = {
  AI: 'border-primary/40 bg-primary/10 text-primary',
  COMPANY: 'border-blue-500/30 bg-blue-500/10 text-blue-400',
  ACCOUNTANT: 'border-success/30 bg-success/10 text-success',
  FIRM_ADMIN: 'border-warning/30 bg-warning/10 text-warning',
  SYSTEM: 'border-border text-muted-foreground',
};

export function DocumentTimeline({ documentId }: { documentId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['document-timeline', documentId],
    queryFn: () => documentsApi.listTimeline(documentId),
  });

  if (isLoading) return <Skeleton className="h-32 w-full" />;

  return (
    <div className="rounded-lg border border-border/60 p-3">
      <div className="mb-3 flex items-center gap-2">
        <Clock className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Processing history</h3>
      </div>
      {!data?.length && (
        <p className="text-xs text-muted-foreground">No timeline events yet.</p>
      )}
      <ol className="relative space-y-0 border-l border-border/60 pl-4">
        {data?.map((e, i) => (
          <TimelineItem key={e.id} event={e} isLast={i === data.length - 1} />
        ))}
      </ol>
    </div>
  );
}

function TimelineItem({ event, isLast }: { event: DocumentTimelineEvent; isLast: boolean }) {
  const color = ACTOR_COLORS[event.actorKind] ?? ACTOR_COLORS.SYSTEM;
  return (
    <li className={cn('relative pb-4', isLast && 'pb-0')}>
      <span
        className={cn(
          'absolute -left-[1.35rem] top-1 flex h-5 w-5 items-center justify-center rounded-full border bg-background',
          event.actorKind === 'AI' ? 'border-primary' : 'border-border',
        )}
      >
        {event.actorKind === 'AI' ? (
          <Bot className="h-3 w-3 text-primary" />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
        )}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-medium">{event.label}</p>
        <Badge variant="outline" className={cn('text-[10px]', color)}>
          {event.actorName ?? event.actorKind}
        </Badge>
        {event.durationMs != null && event.durationMs > 0 && (
          <span className="text-[10px] text-muted-foreground">
            {(event.durationMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>
      {event.summary && event.summary !== event.label && (
        <p className="mt-0.5 text-xs text-muted-foreground">{event.summary}</p>
      )}
      <p className="mt-0.5 text-[10px] text-muted-foreground">
        {formatDateTime(event.createdAt)}
      </p>
    </li>
  );
}
