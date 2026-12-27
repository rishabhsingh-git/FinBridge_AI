'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import { Logo } from '@/components/brand/logo';

interface AuthGuardProps {
  children: ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasSession = Boolean(user && accessToken);

  useEffect(() => {
    if (!hydrated) return;
    if (!hasSession) {
      router.replace('/login');
    }
  }, [hydrated, hasSession, router]);

  if (hasSession) {
    return <>{children}</>;
  }

  if (!hydrated) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
        <Logo showWordmark={false} className="scale-150" />
        <p className="text-sm text-muted-foreground">Loading workspace…</p>
      </div>
      </div>
    );
  }

  return null;
}
