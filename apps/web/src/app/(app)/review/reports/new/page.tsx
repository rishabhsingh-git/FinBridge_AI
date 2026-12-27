'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Loader2, Plus, Sparkles, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { CompanyDto, CreateMISReportRequest, DocumentDto } from '@fin-bridge/types';
import { PageShell } from '@/components/app/page-shell';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { reportsApi } from '@/lib/reports-api';
import { companiesApi } from '@/lib/companies-api';
import { documentsApi } from '@/lib/documents-api';
import { extractApiError } from '@/lib/api-client';

type SummaryField = { key: string; label: string; value: string };

const DEFAULT_SUMMARY: SummaryField[] = [
  { key: 'totalRevenue', label: 'Total revenue', value: '' },
  { key: 'totalExpenses', label: 'Total expenses', value: '' },
  { key: 'netProfit', label: 'Net profit', value: '' },
  { key: 'burnRate', label: 'Burn rate', value: '' },
  { key: 'runway', label: 'Runway (months)', value: '' },
];

function thisMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function NewReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedCompany = searchParams.get('companyId') ?? '';

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: companiesApi.list,
  });

  const [companyId, setCompanyId] = useState(preselectedCompany);
  useEffect(() => {
    if (preselectedCompany) setCompanyId(preselectedCompany);
  }, [preselectedCompany]);

  const [title, setTitle] = useState('Monthly MIS — ' + thisMonth());
  const [period, setPeriod] = useState(thisMonth());
  const [summary, setSummary] = useState<SummaryField[]>(DEFAULT_SUMMARY);
  const [bullets, setBullets] = useState<string[]>(['']);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DocumentDto | null>(null);
  const [uploading, setUploading] = useState(false);

  const updateSummary = (key: string, value: string) =>
    setSummary((prev) => prev.map((f) => (f.key === key ? { ...f, value } : f)));

  const create = useMutation({
    mutationFn: async () => {
      let storageKey: string | undefined;
      if (pdfFile && !uploadedDoc && companyId) {
        setUploading(true);
        try {
          const doc = await documentsApi.upload({
            file: pdfFile,
            companyId,
            type: 'MIS_REPORT',
          });
          storageKey = doc.storageKey;
          setUploadedDoc(doc);
        } finally {
          setUploading(false);
        }
      } else if (uploadedDoc) {
        storageKey = uploadedDoc.storageKey;
      }

      const body: CreateMISReportRequest = {
        companyId,
        title,
        period,
        storageKey,
        summary: Object.fromEntries(
          summary
            .filter((f) => f.value.trim() !== '')
            .map((f) => [f.key, Number(f.value)]),
        ),
        highlights: {
          bullets: bullets.map((b) => b.trim()).filter(Boolean),
        },
      };
      return reportsApi.create(body);
    },
    onSuccess: () => {
      toast.success('Report drafted');
      router.push('/review/reports');
    },
    onError: (err) =>
      toast.error('Could not save report', { description: extractApiError(err) }),
  });

  return (
    <PageShell
      title="New MIS report"
      subtitle="Draft a monthly report for a client company. You can publish it once it's ready."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
          <Button
            onClick={() => create.mutate()}
            disabled={!companyId || !title || !period || create.isPending || uploading}
            className="gap-1.5"
          >
            {(create.isPending || uploading) && <Loader2 className="h-4 w-4 animate-spin" />}
            Save draft
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Basics</CardTitle>
              <CardDescription>
                Pick the client, period, and a clear title for this report.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Client company</Label>
                <CompanySelect
                  value={companyId}
                  onChange={setCompanyId}
                  companies={companies ?? []}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title">Report title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Monthly MIS — March 2026"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="period">Period (YYYY-MM)</Label>
                <Input
                  id="period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  placeholder="2026-03"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Financial summary</CardTitle>
              <CardDescription>
                Leave fields blank to omit. Numbers only — currency is your tenant default.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              {summary.map((f) => (
                <div key={f.key} className="space-y-1.5">
                  <Label>{f.label}</Label>
                  <Input
                    inputMode="decimal"
                    value={f.value}
                    onChange={(e) => updateSummary(f.key, e.target.value)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Highlights</CardTitle>
                  <CardDescription>
                    3–5 takeaways the client should read first.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1.5"
                  onClick={() => setBullets((p) => [...p, ''])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add bullet
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {bullets.map((b, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <Textarea
                    rows={2}
                    value={b}
                    placeholder={`Highlight ${i + 1}`}
                    onChange={(e) =>
                      setBullets((p) => p.map((x, idx) => (idx === i ? e.target.value : x)))
                    }
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setBullets((p) => p.filter((_, idx) => idx !== i))}
                    disabled={bullets.length === 1}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="sticky top-20">
            <CardHeader>
              <Badge className="w-fit">
                <Sparkles className="h-3 w-3" /> Optional
              </Badge>
              <CardTitle className="mt-2 text-base">Attach a PDF</CardTitle>
              <CardDescription>
                Upload the formal report PDF to give clients a downloadable artifact.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border/60 bg-card/40 px-6 py-8 text-center transition-colors hover:border-primary/40 hover:bg-card/70">
                <Upload className="h-6 w-6 text-muted-foreground" />
                <p className="text-xs font-medium">
                  {pdfFile ? pdfFile.name : 'Click to choose a PDF'}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Will upload when you save the draft
                </p>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPdfFile(f);
                      setUploadedDoc(null);
                    }
                  }}
                />
              </label>
              {pdfFile && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full"
                  onClick={() => setPdfFile(null)}
                >
                  Remove file
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

function CompanySelect({
  value,
  onChange,
  companies,
}: {
  value: string;
  onChange: (v: string) => void;
  companies: CompanyDto[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex h-10 w-full rounded-md border border-input bg-background/60 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <option value="">Select a company…</option>
      {companies.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
