'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth-store';
import { navForRole } from '@/components/app/sidebar-nav';
import { documentsApi } from '@/lib/documents-api';

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const { data: docs } = useQuery({
    queryKey: ['cmd-search-docs', q],
    queryFn: () => documentsApi.list({ limit: 20 }),
    enabled: open && q.length > 1,
    staleTime: 15_000,
  });

  const navItems = useMemo(() => {
    if (!user) return [];
    return navForRole(user.role).flatMap((s) => s.items);
  }, [user]);

  const filteredNav = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return navItems;
    return navItems.filter(
      (i) =>
        i.label.toLowerCase().includes(needle) || i.href.toLowerCase().includes(needle),
    );
  }, [navItems, q]);

  const filteredDocs = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle || !docs) return [];
    return docs
      .filter((d) => d.originalName.toLowerCase().includes(needle))
      .slice(0, 6);
  }, [docs, q]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQ('');
      router.push(href);
    },
    [router],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-lg border border-border/60 bg-card/50 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-card/80 md:flex"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search pages & documents…</span>
        <kbd className="ml-2 inline-flex rounded border border-border/60 bg-background/50 px-1.5 py-0.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-border/70 bg-popover shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search navigation or documents…"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="max-h-80 overflow-y-auto p-2 scrollbar-thin">
              {(q.trim() ? filteredNav : navItems).map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => go(item.href)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
                >
                  <item.icon className="h-4 w-4 text-primary" />
                  {item.label}
                </button>
              ))}
              {filteredDocs.length > 0 && (
                <>
                  <p className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Documents
                  </p>
                  {filteredDocs.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => go(`/review/${d.id}`)}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
                    >
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="truncate">{d.originalName}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
