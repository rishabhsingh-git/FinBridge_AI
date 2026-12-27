export interface DocumentTimelineEvent {
  id: string;
  eventType: string;
  label: string;
  summary?: string | null;
  actorKind: 'AI' | 'COMPANY' | 'ACCOUNTANT' | 'FIRM_ADMIN' | 'SYSTEM';
  actorName?: string | null;
  durationMs?: number | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface FieldAiInsight {
  field: string;
  label: string;
  confidence: number;
  severity: 'low' | 'medium' | 'high';
  why: string;
  suggestedAction: string;
  suggestedValue?: string | null;
}
