'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { CopilotMessage, SuggestedAction } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { copilotApi } from '@/lib/copilot-api';
import { extractApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface CopilotPanelProps {
  documentId: string;
  transactionId?: string;
  starters?: string[];
}

const DEFAULT_STARTERS = [
  'Explain the extracted fields.',
  'Are there any anomalies I should review?',
  'Suggest the best payment head for this invoice.',
  'Is this a duplicate of an earlier invoice?',
];

export function CopilotPanel({ documentId, transactionId, starters }: CopilotPanelProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [actions, setActions] = useState<SuggestedAction[]>([]);

  const askMutation = useMutation({
    mutationFn: (question: string) =>
      copilotApi.ask({
        documentId,
        transactionId,
        question,
        history: messages,
      }),
    onSuccess: (res, question) => {
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: question },
        { role: 'assistant', content: res.reply },
      ]);
      setActions(res.suggestedActions ?? []);
      setInput('');
    },
    onError: (err) => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Sorry — the copilot is unavailable: ${extractApiError(err)}`,
        },
      ]);
    },
  });

  const send = (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || askMutation.isPending) return;
    askMutation.mutate(q);
  };

  const starterList = starters ?? DEFAULT_STARTERS;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium">AI Copilot</p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Context-aware · This document
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-[10px]">Live</Badge>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto scrollbar-thin px-4 py-3">
        {messages.length === 0 && !askMutation.isPending && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Ask anything about this invoice — extracted fields, anomalies, categorization, duplicates.
            </p>
            <div className="space-y-2">
              {starterList.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="block w-full rounded-lg border border-border/60 bg-card/40 px-3 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-card/80"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'flex',
                m.role === 'user' ? 'justify-end' : 'justify-start',
              )}
            >
              <div
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-xs leading-relaxed',
                  m.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border/60 bg-card/60 text-foreground',
                )}
              >
                {m.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {askMutation.isPending && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-lg border border-border/60 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Thinking…
            </div>
          </div>
        )}

        {actions.length > 0 && !askMutation.isPending && (
          <div className="space-y-1.5">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Suggested actions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {actions.map((a, i) => (
                <Badge key={i} variant="outline" className="text-[10px]">
                  {a.label}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-border/60 p-3">
        <div className="flex items-end gap-2">
          <Textarea
            placeholder="Ask the copilot…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            className="min-h-0 text-xs"
          />
          <Button
            size="icon"
            onClick={() => send()}
            disabled={!input.trim() || askMutation.isPending}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
