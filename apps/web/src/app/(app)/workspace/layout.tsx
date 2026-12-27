import { SubscriptionGate } from '@/components/firm/subscription-gate';

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <SubscriptionGate>{children}</SubscriptionGate>;
}
