'use client';

import { PageShell } from '@/components/app/page-shell';
import { TransactionsTable } from '@/components/lists/transactions-table';

export default function WorkspaceTransactionsPage() {
  return (
    <PageShell
      title="Transactions"
      subtitle="Approved and in-flight financial records from your uploads."
    >
      <TransactionsTable title="All transactions" />
    </PageShell>
  );
}
