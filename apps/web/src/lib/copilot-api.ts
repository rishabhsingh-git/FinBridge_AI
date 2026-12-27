'use client';

import type { CopilotMessage, CopilotResponse } from '@fin-bridge/types';
import { apiPost } from './api-client';

export interface CopilotAskRequest {
  documentId: string;
  transactionId?: string;
  question: string;
  history?: CopilotMessage[];
}

export const copilotApi = {
  ask: (body: CopilotAskRequest) =>
    apiPost<CopilotResponse, CopilotAskRequest>('/copilot/ask', body),
};
