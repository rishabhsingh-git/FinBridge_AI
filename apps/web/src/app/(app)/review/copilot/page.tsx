'use client';

import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { PageShell } from '@/components/app/page-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function CopilotHubPage() {
  const router = useRouter();

  return (
    <PageShell
      title="AI Copilot"
      subtitle="Context-aware assistance opens inside each document review workspace."
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Review with copilot
          </CardTitle>
          <CardDescription>
            Open any item from the Review Queue to chat with the AI about extracted fields,
            anomalies, and categorization — side by side with the invoice.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => router.push('/review')}>Go to review queue</Button>
        </CardContent>
      </Card>
    </PageShell>
  );
}
