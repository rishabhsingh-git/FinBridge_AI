'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareWarning, Send } from 'lucide-react';
import { toast } from 'sonner';
import type { ClarificationRequestType, DocumentClarificationDto } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { documentsApi } from '@/lib/documents-api';
import { extractApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { formatDateTime } from '@/lib/utils';
import { useState } from 'react';

const REQUEST_TYPES: { value: ClarificationRequestType; label: string }[] = [
  { value: 'MISSING_GSTIN', label: 'Missing GSTIN' },
  { value: 'UNCLEAR_SCAN', label: 'Unclear scan' },
  { value: 'DUPLICATE_CONFIRM', label: 'Confirm duplicate' },
  { value: 'MISSING_ATTACHMENT', label: 'Missing page/attachment' },
  { value: 'VENDOR_MISMATCH', label: 'Vendor mismatch' },
  { value: 'AMOUNT_MISMATCH', label: 'Amount mismatch' },
  { value: 'MISSING_SIGNATURE', label: 'Missing signature/stamp' },
  { value: 'OTHER', label: 'Other' },
];

const STATUS_TONE: Record<string, 'default' | 'warning' | 'success'> = {
  OPEN: 'warning',
  REPLIED: 'default',
  RESOLVED: 'success',
};

export function ClarificationPanel({
  documentId,
  transactionId,
}: {
  documentId: string;
  transactionId?: string;
}) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const isAccountant = user?.role === 'ACCOUNTANT' || user?.role === 'FIRM_ADMIN';
  const isCompany =
    user?.role === 'COMPANY_ADMIN' || user?.role === 'COMPANY_USER';

  const [requestType, setRequestType] = useState<ClarificationRequestType>('MISSING_GSTIN');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [message, setMessage] = useState('');
  const { data: items } = useQuery({
    queryKey: ['clarifications', documentId],
    queryFn: () => documentsApi.listClarifications(documentId),
  });

  const create = useMutation({
    mutationFn: () =>
      documentsApi.createClarification(documentId, {
        requestType,
        priority,
        message,
        transactionId,
      }),
    onSuccess: () => {
      toast.success('Request sent to company');
      setMessage('');
      void qc.invalidateQueries({ queryKey: ['clarifications', documentId] });
      void qc.invalidateQueries({ queryKey: ['document', documentId] });
    },
    onError: (e) => toast.error(extractApiError(e)),
  });

  const replyMut = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      documentsApi.replyClarification(documentId, id, { reply: text }),
    onSuccess: () => {
      toast.success('Reply sent');
      void qc.invalidateQueries({ queryKey: ['clarifications', documentId] });
    },
    onError: (e) => toast.error(extractApiError(e)),
  });

  const resolve = useMutation({
    mutationFn: (id: string) => documentsApi.resolveClarification(documentId, id),
    onSuccess: () => {
      toast.success('Request resolved');
      void qc.invalidateQueries({ queryKey: ['clarifications', documentId] });
    },
  });

  return (
    <div className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-3">
      <div className="flex items-center gap-2">
        <MessageSquareWarning className="h-4 w-4 text-warning" />
        <h3 className="text-sm font-semibold">Requests &amp; clarifications</h3>
      </div>

      {isAccountant && (
        <div className="space-y-2 rounded-md border border-border/60 bg-card/50 p-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            New request to company
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as ClarificationRequestType)}
            >
              {REQUEST_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
            >
              <option value="LOW">Low priority</option>
              <option value="MEDIUM">Medium priority</option>
              <option value="HIGH">High priority</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Explain what the company should provide…"
            className="w-full resize-none rounded-md border border-input bg-background px-2 py-1.5 text-xs"
          />
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!message.trim() || create.isPending}
            onClick={() => create.mutate()}
          >
            <Send className="h-3.5 w-3.5" /> Send request
          </Button>
        </div>
      )}

      <div className="space-y-2">
        {!items?.length && (
          <p className="text-xs text-muted-foreground">No clarification requests yet.</p>
        )}
        {items?.map((c) => (
          <ClarificationRow
            key={c.id}
            item={c}
            isCompany={isCompany}
            isAccountant={isAccountant}
            onReply={(text) => replyMut.mutate({ id: c.id, text })}
            onResolve={() => resolve.mutate(c.id)}
            replyPending={replyMut.isPending}
          />
        ))}
      </div>
    </div>
  );
}

function ClarificationRow({
  item,
  isCompany,
  isAccountant,
  onReply,
  onResolve,
  replyPending,
}: {
  item: DocumentClarificationDto;
  isCompany: boolean;
  isAccountant: boolean;
  onReply: (text: string) => void;
  onResolve: () => void;
  replyPending: boolean;
}) {
  const [reply, setReply] = useState('');
  return (
    <div className="rounded-md border border-border/60 bg-card/60 p-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={STATUS_TONE[item.status] ?? 'default'}>{item.status}</Badge>
        <Badge variant="outline">{item.priority}</Badge>
        <span className="text-muted-foreground">
          {item.requestType.replace(/_/g, ' ')} · {formatDateTime(item.createdAt)}
        </span>
      </div>
      <p className="mt-1.5 font-medium">{item.message}</p>
      <p className="mt-0.5 text-muted-foreground">
        Requested by {item.requestedByName}
        {item.requestedByRole ? ` (${item.requestedByRole.replace(/_/g, ' ')})` : ''}
      </p>
      {item.reply && (
        <p className="mt-2 rounded bg-muted/40 p-2">
          <span className="font-medium">Company reply: </span>
          {item.reply}
        </p>
      )}
      {isCompany && item.status === 'OPEN' && (
        <div className="mt-2 space-y-1">
          <textarea
            rows={2}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Your reply…"
            className="w-full resize-none rounded-md border border-input bg-background px-2 py-1 text-xs"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!reply.trim() || replyPending}
              onClick={() => onReply(reply)}
            >
              Reply
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href="/workspace/upload">Re-upload file</a>
            </Button>
          </div>
        </div>
      )}
      {isAccountant && item.status !== 'RESOLVED' && (
        <Button size="sm" variant="outline" className="mt-2" onClick={onResolve}>
          Mark resolved
        </Button>
      )}
    </div>
  );
}
