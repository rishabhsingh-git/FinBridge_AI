'use client';

import { FileSearch, ListChecks, Route, Sparkles } from 'lucide-react';
import type { DocumentDto, DocumentIntelligence } from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';

const KIND_LABEL: Record<string, string> = {
  TAX_INVOICE: 'Tax invoice',
  PAYSLIP: 'Payslip',
  BANK_STATEMENT: 'Bank statement',
  RECEIPT: 'Receipt',
  UTILITY_BILL: 'Utility bill',
  CONTRACT: 'Contract',
  LEDGER: 'Ledger',
  UNKNOWN: 'Financial document',
};

function readIntelligence(doc: DocumentDto): DocumentIntelligence | null {
  return (
    (doc.aiMeta as { documentIntelligence?: DocumentIntelligence } | null)
      ?.documentIntelligence ?? null
  );
}

export function AiIntelligencePanel({
  document,
  isCompanyUser,
}: {
  document: DocumentDto;
  isCompanyUser: boolean;
}) {
  const intel = readIntelligence(document);
  if (!intel) return null;

  const summary = isCompanyUser ? intel.summaryCompany : intel.summaryAccountant;
  const actions = isCompanyUser
    ? intel.suggestedActionsCompany
    : intel.suggestedActionsAccountant;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="gap-1 bg-primary/20 text-primary hover:bg-primary/25">
          <FileSearch className="h-3 w-3" />
          Detected: {KIND_LABEL[intel.detectedKind] ?? intel.detectedKind}
        </Badge>
        <Badge variant="outline" className="tabular-nums">
          {Math.round(intel.kindConfidence * 100)}% confidence
        </Badge>
        <Badge variant="outline" className="text-[10px]">
          {intel.validationProfile}
        </Badge>
      </div>

      <div className="rounded-lg border border-primary/20 bg-gradient-to-r from-primary/10 via-transparent to-transparent px-3 py-2.5">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-xs font-semibold text-foreground">
              {isCompanyUser ? 'AI document insight' : 'AI accounting analysis'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{summary}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-md border border-border/50 bg-card/40 px-2.5 py-2">
          <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            <Route className="h-3 w-3" /> Workflow
          </p>
          <p className="mt-0.5 text-[11px] text-foreground">{intel.workflowRoute}</p>
        </div>
        <div className="rounded-md border border-border/50 bg-card/40 px-2.5 py-2">
          <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            <ListChecks className="h-3 w-3" /> Required fields
          </p>
          <p className="mt-0.5 text-[11px] text-foreground">
            {intel.requiredFields.slice(0, 4).join(' · ')}
          </p>
        </div>
      </div>

      {intel.skippedValidations.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          <span className="font-medium text-foreground">Skipped for this type: </span>
          {intel.skippedValidations.join(' · ')}
        </p>
      )}

      {actions.length > 0 && (
        <div className="rounded-md border border-border/60 bg-muted/20 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {isCompanyUser ? 'What you can do' : 'Suggested next actions'}
          </p>
          <ul className="mt-1 space-y-0.5 text-xs text-foreground">
            {actions.slice(0, 4).map((a) => (
              <li key={a} className="flex gap-1.5">
                <span className="text-primary">•</span>
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
