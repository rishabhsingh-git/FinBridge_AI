'use client';

import { useEffect, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { config } from '@/lib/config';
import { useAuthStore } from '@/lib/auth-store';
import { useNotificationStore, type AppNotification } from '@/lib/notification-store';

let socket: Socket | null = null;

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const hydrated = useAuthStore((s) => s.hydrated);
  const push = useNotificationStore((s) => s.push);

  useEffect(() => {
    if (!hydrated || !accessToken) {
      socket?.disconnect();
      socket = null;
      return;
    }

    const base = config.apiBaseUrl.replace(/\/$/, '');
    socket = io(base, {
      path: '/socket.io',
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('notification', (payload: Omit<AppNotification, 'read'>) => {
      push({ ...payload, read: false });
    });

    return () => {
      socket?.disconnect();
      socket = null;
    };
  }, [hydrated, accessToken, push]);

  return <>{children}</>;
}
