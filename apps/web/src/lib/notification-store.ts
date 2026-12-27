'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AppNotification {
  id: string;
  type: 'UPLOAD' | 'EXTRACT' | 'REVIEW' | 'APPROVE' | 'REJECT' | 'INFO';
  title: string;
  message: string;
  href?: string;
  createdAt: string;
  read: boolean;
}

interface NotificationState {
  items: AppNotification[];
  push: (n: Omit<AppNotification, 'read'> & { read?: boolean }) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
  unreadCount: () => number;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      items: [],
      push: (n) =>
        set((s) => ({
          items: [
            { ...n, read: n.read ?? false },
            ...s.items.filter((x) => x.id !== n.id),
          ].slice(0, 50),
        })),
      markRead: (id) =>
        set((s) => ({
          items: s.items.map((x) => (x.id === id ? { ...x, read: true } : x)),
        })),
      markAllRead: () =>
        set((s) => ({ items: s.items.map((x) => ({ ...x, read: true })) })),
      clear: () => set({ items: [] }),
      unreadCount: () => get().items.filter((x) => !x.read).length,
    }),
    { name: 'finbridge-notifications' },
  ),
);
