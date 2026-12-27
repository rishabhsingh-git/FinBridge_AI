'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { UserMenu } from '@/components/app/user-menu';
import { ThemeToggle } from '@/components/app/theme-toggle';
import { useAuthStore } from '@/lib/auth-store';
import { navForRole } from '@/components/app/sidebar-nav';
import { cn } from '@/lib/utils';

export function Sidebar() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  const sections = navForRole(user.role);

  return (
    <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 bg-card/30 backdrop-blur-xl md:flex">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto scrollbar-thin px-3 py-2">
        {sections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {section.heading && (
              <p className="px-3 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                {section.heading}
              </p>
            )}
            {section.items.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== '/' && pathname?.startsWith(item.href + '/'));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-primary" />
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && (
                    <Badge variant="default" className="text-[10px]">
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-border/60 p-3">
        <div className="mb-2 flex justify-end">
          <ThemeToggle />
        </div>
        <UserMenu />
      </div>
    </aside>
  );
}
