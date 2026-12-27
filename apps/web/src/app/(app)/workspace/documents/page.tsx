'use client';

import Link from 'next/link';
import { PageShell } from '@/components/app/page-shell';
import { DocumentsTable } from '@/components/lists/documents-table';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';

export default function WorkspaceDocumentsPage() {
  return (
    <PageShell
      title="Documents"
      subtitle="All uploads for your company — track AI extraction and review status."
      actions={
        <Link href="/workspace/upload">
          <Button size="sm" className="gap-2">
            <Upload className="h-4 w-4" /> Upload
          </Button>
        </Link>
      }
    >
      <DocumentsTable title="Your documents" />
    </PageShell>
  );
}
