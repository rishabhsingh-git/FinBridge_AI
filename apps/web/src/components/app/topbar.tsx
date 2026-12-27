'use client';

import { CommandMenu } from '@/components/app/command-menu';
import { NotificationBell } from '@/components/app/notification-bell';
import { ThemeToggle } from '@/components/app/theme-toggle';

interface TopbarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function Topbar({ title, subtitle, actions }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/70 px-6 backdrop-blur-xl">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && (
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        )}
      </div>
      <CommandMenu />
      <ThemeToggle />
      <NotificationBell />
      {actions}
    </header>
  );
}
