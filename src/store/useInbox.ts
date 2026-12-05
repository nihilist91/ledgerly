import { create } from 'zustand';
import * as ib from '@/db/inbox';
import type { InboxItem } from '@/db/inbox';
import { Notifications } from '@/lib/notifications';

export type { InboxItem };

interface InboxState {
  items: InboxItem[];
  unread: number;
  /** Copies notifications currently shown in the phone's notification bar into the inbox. */
  sync: () => Promise<void>;
  add: (n: Notifications.Notification, read?: boolean) => void;
  open: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
}

function toItem(n: Notifications.Notification): Omit<InboxItem, 'read'> | null {
  const c = n.request.content;
  if (!c.title && !c.body) return null;
  const url = c.data?.url;
  return { id: n.request.identifier, title: c.title ?? '', body: c.body ?? null, url: typeof url === 'string' ? url : null, at: n.date || Date.now() };
}

const load = () => {
  const items = ib.listInbox();
  return { items, unread: items.filter((i) => !i.read).length };
};

export const useInbox = create<InboxState>((set) => ({
  items: [],
  unread: 0,
  sync: async () => {
    try {
      const shown = await Notifications.getPresentedNotificationsAsync();
      for (const n of shown) {
        const item = toItem(n);
        if (item) ib.addInbox(item);
      }
      ib.pruneInbox();
    } catch {
      // notifications unavailable (e.g. permission off) — keep what we have
    }
    set(load());
  },
  add: (n, read = false) => {
    const item = toItem(n);
    if (!item) return;
    ib.addInbox(item, read);
    set(load());
  },
  open: (id) => {
    ib.markRead(id);
    Notifications.dismissNotificationAsync(id).catch(() => {});
    set(load());
  },
  markAllRead: () => {
    ib.markAllRead();
    set(load());
  },
  clear: () => {
    ib.clearInbox();
    Notifications.dismissAllNotificationsAsync().catch(() => {});
    Notifications.setBadgeCountAsync(0).catch(() => {});
    set(load());
  },
}));
