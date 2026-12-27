'use client';

import { useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/app/page-shell';
import { TransactionsTable } from '@/components/lists/transactions-table';
import { ReviewPageActions } from '@/components/review/review-page-actions';

export default function ReviewTransactionsPage() {
  const searchParams = useSearchParams();
  const companyId = searchParams.get('companyId') ?? undefined;

  return (
    <PageShell
      title="Transactions"
      subtitle="Extracted invoices awaiting or past review."
      actions={<ReviewPageActions />}
    >
      <TransactionsTable
        title="Transactions"
        companyId={companyId}
        showCompany={!companyId}
      />
    </PageShell>
  );
}
