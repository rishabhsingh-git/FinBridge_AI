'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import { homeForRole } from '@/lib/roles';
import { Logo } from '@/components/brand/logo';

export default function RootPage() {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(user ? homeForRole(user.role) : '/login');
  }, [hydrated, user, router]);

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4 animate-fade-in">
        <Logo showWordmark={false} className="scale-150" />
        <p className="text-sm text-muted-foreground">Loading FinBridge…</p>
      </div>
    </div>
  );
}
