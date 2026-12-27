'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { documentsApi } from '@/lib/documents-api';
import { extractApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth-store';

export function DocumentComments({ documentId }: { documentId: string }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [body, setBody] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['document-comments', documentId],
    queryFn: () => documentsApi.listComments(documentId),
  });

  const post = useMutation({
    mutationFn: () => documentsApi.addComment(documentId, body.trim()),
    onSuccess: () => {
      setBody('');
      void queryClient.invalidateQueries({ queryKey: ['document-comments', documentId] });
    },
    onError: (err) => toast.error('Could not post comment', { description: extractApiError(err) }),
  });

  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-muted/10 p-3">
      <div className="flex items-center gap-2 text-xs font-medium">
        <MessageSquare className="h-3.5 w-3.5 text-primary" />
        Discussion
      </div>
      {isLoading && <p className="text-xs text-muted-foreground">Loading comments…</p>}
      <ul className="max-h-40 space-y-2 overflow-y-auto scrollbar-thin">
        {data?.length === 0 && (
          <p className="text-xs text-muted-foreground">No messages yet. Start the thread.</p>
        )}
        {data?.map((c) => (
          <li
            key={c.id}
            className={`rounded-md px-2.5 py-2 text-xs ${
              c.authorId === user?.id ? 'bg-primary/10' : 'bg-card'
            }`}
          >
            <p className="font-medium text-foreground">
              {c.authorName}
              <span className="ml-1 font-normal text-muted-foreground">
                · {formatDate(c.createdAt)}
              </span>
            </p>
            <p className="mt-0.5 leading-relaxed text-foreground/90">{c.body}</p>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Ask for clarification or leave a note…"
          rows={2}
          className="flex-1 resize-none rounded-md border border-input bg-background px-2 py-1.5 text-xs"
        />
        <Button
          type="button"
          size="sm"
          disabled={!body.trim() || post.isPending}
          onClick={() => post.mutate()}
          className="self-end"
        >
          {post.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
