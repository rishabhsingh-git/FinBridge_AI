import { SubscriptionGate } from '@/components/firm/subscription-gate';

export default function FirmLayout({ children }: { children: React.ReactNode }) {
  return <SubscriptionGate>{children}</SubscriptionGate>;
}
