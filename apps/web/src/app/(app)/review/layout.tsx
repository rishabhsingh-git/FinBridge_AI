import { Suspense } from 'react';
import { SubscriptionGate } from '@/components/firm/subscription-gate';

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <SubscriptionGate>
      <Suspense>{children}</Suspense>
    </SubscriptionGate>
  );
}
