'use client';

import { motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  Download,
  FileSpreadsheet,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  MISCategoryBreakdownDto,
  MISReportDto,
  MISTopVendorDto,
} from '@fin-bridge/types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';

interface ReportCardProps {
  report: MISReportDto;
  showCompany?: boolean;
  onPublish?: () => void;
  publishing?: boolean;
  onSubmitForPublication?: () => void;
  submitting?: boolean;
  onDelete?: () => void;
  deleting?: boolean;
  index?: number;
}

const STATUS_VARIANT: Record<
  MISReportDto['status'],
  'default' | 'success' | 'warning' | 'destructive' | 'outline'
> = {
  DRAFT: 'default',
  AWAITING_PUBLICATION: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'outline',
};

const SUMMARY_LABELS: Record<string, string> = {
  totalRevenue: 'Revenue',
  totalExpenses: 'Expenses',
  netProfit: 'Net profit',
  totalTax: 'GST / Tax',
  averageInvoice: 'Avg invoice',
  burnRate: 'Burn rate',
  runway: 'Runway (mo)',
  transactionCount: 'Transactions',
  uniqueVendors: 'Vendors',
};

const NUMERIC_KEYS = new Set([
  'totalRevenue',
  'totalExpenses',
  'netProfit',
  'totalTax',
  'averageInvoice',
  'burnRate',
  'runway',
  'transactionCount',
  'uniqueVendors',
  'momChangePercent',
]);

function renderMetric(k: string, v: unknown): string {
  if (typeof v !== 'number') return '—';
  if (k === 'runway') return `${v} mo`;
  if (k === 'transactionCount' || k === 'uniqueVendors') return v.toLocaleString('en-IN');
  if (k === 'momChangePercent') return `${v.toFixed(1)}%`;
  return formatCurrency(v);
}

export function ReportCard({
  report,
  showCompany,
  onPublish,
  publishing,
  onSubmitForPublication,
  submitting,
  onDelete,
  deleting,
  index = 0,
}: ReportCardProps) {
  const isPublished = report.status === 'PUBLISHED';
  const isDraft = report.status === 'DRAFT';
  const summary = (report.summary ?? {}) as Record<string, unknown>;
  const summaryKeys = Object.keys(summary).filter(
    (k) => NUMERIC_KEYS.has(k) && summary[k] != null && typeof summary[k] === 'number',
  );
  const categories = (summary.categories as MISCategoryBreakdownDto[] | undefined) ?? [];
  const topVendors = (summary.topVendors as MISTopVendorDto[] | undefined) ?? [];
  const bullets = report.highlights?.bullets ?? [];
  const narrative = report.highlights?.narrative;
  const aiModel = report.highlights?.aiModel;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
    >
      <Card className="overflow-hidden">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                <p className="truncate text-base font-semibold tracking-tight">
                  {report.title}
                </p>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {showCompany && report.companyName && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> {report.companyName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> {report.period}
                </span>
                <span>· created {formatDate(report.createdAt)}</span>
                {isPublished && report.publishedAt && (
                  <span>· published {formatDate(report.publishedAt)}</span>
                )}
              </div>
            </div>
            <Badge variant={STATUS_VARIANT[report.status]}>
              {report.status.replace('_', ' ')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {summaryKeys.length > 0 && (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
              {summaryKeys.map((k) => (
                <div
                  key={k}
                  className="rounded-lg border border-border/60 bg-card/40 p-3"
                >
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {SUMMARY_LABELS[k] ?? k}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">
                    {renderMetric(k, summary[k])}
                  </p>
                </div>
              ))}
            </div>
          )}

          {categories.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Payment heads & subheads
              </p>
              <div className="space-y-1">
                {categories.slice(0, 6).map((c) => (
                  <div
                    key={c.category}
                    className="flex items-center justify-between rounded-md border border-border/40 bg-card/30 px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium">{c.category}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span>{c.transactionCount} txn</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatCurrency(c.amount)}</span>
                      <span className="tabular-nums text-primary">
                        ({c.percentage.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {topVendors.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Top vendors
              </p>
              <div className="space-y-1">
                {topVendors.slice(0, 5).map((v) => (
                  <div
                    key={v.vendor}
                    className="flex items-center justify-between rounded-md border border-border/40 bg-card/30 px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium">{v.vendor}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span>{v.transactionCount} txn</span>
                      <span>·</span>
                      <span className="tabular-nums">{formatCurrency(v.amount)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {narrative && (
            <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-primary">
                Executive summary
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                {narrative}
              </p>
            </div>
          )}

          {bullets.length > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3 w-3 text-primary" />
                AI insights
                {aiModel && (
                  <span className="ml-1 normal-case text-[9px] text-muted-foreground/70">
                    · {aiModel}
                  </span>
                )}
              </p>
              <ul className="space-y-1">
                {bullets.map((b, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-foreground/90"
                  >
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(report.downloadUrl || onPublish || onSubmitForPublication || onDelete) && (
            <div className="flex items-center gap-2 border-t border-border/60 pt-3">
              {report.downloadUrl && (
                <a href={report.downloadUrl} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline" className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> Download PDF
                  </Button>
                </a>
              )}
              {onSubmitForPublication && isDraft && (
                <Button
                  size="sm"
                  onClick={onSubmitForPublication}
                  disabled={submitting}
                  className="gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Submitting…' : 'Submit for publication'}
                </Button>
              )}
              {onPublish && !isPublished && !isDraft && (
                <Button size="sm" onClick={onPublish} disabled={publishing} className="gap-1.5">
                  <Send className="h-3.5 w-3.5" />
                  {publishing ? 'Publishing…' : 'Publish to company'}
                </Button>
              )}
              {onDelete && isDraft && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={onDelete}
                  disabled={deleting}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
