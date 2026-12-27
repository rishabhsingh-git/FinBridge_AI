'use client';

import { useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/app/page-shell';
import { DocumentsTable } from '@/components/lists/documents-table';
import { ReviewPageActions } from '@/components/review/review-page-actions';

export default function ReviewDocumentsPage() {
  const searchParams = useSearchParams();
  const companyId = searchParams.get('companyId') ?? undefined;

  return (
    <PageShell
      title="Documents"
      subtitle="Client documents across companies you serve."
      actions={<ReviewPageActions />}
    >
      <DocumentsTable
        title="Documents"
        companyId={companyId}
        showCompany={!companyId}
      />
    </PageShell>
  );
}
