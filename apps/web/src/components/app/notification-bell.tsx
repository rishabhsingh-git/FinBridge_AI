'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useNotificationStore } from '@/lib/notification-store';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export function NotificationBell() {
  const items = useNotificationStore((s) => s.items);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const unread = items.filter((x) => !x.read).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Activity</span>
          {unread > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-[10px] font-normal text-primary hover:underline"
            >
              Mark all read
            </button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            Uploads and AI events will appear here in real time.
          </p>
        )}
        {items.slice(0, 12).map((n) => (
          <DropdownMenuItem
            key={n.id}
            className={cn('flex flex-col items-start gap-0.5 py-2', !n.read && 'bg-primary/5')}
            onSelect={() => markRead(n.id)}
            asChild={!!n.href}
          >
            {n.href ? (
              <Link href={n.href} className="w-full">
                <NotificationRow n={n} />
              </Link>
            ) : (
              <NotificationRow n={n} />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationRow({ n }: { n: { title: string; message: string; createdAt: string } }) {
  return (
    <>
      <span className="text-sm font-medium">{n.title}</span>
      <span className="text-xs text-muted-foreground line-clamp-2">{n.message}</span>
      <span className="text-[10px] text-muted-foreground/80">
        {new Date(n.createdAt).toLocaleString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: 'short',
        })}
      </span>
    </>
  );
}
