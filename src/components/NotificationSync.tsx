import { router, type Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Notifications, syncNotifications, urlFromResponse } from '@/lib/notifications';
import { useLedger, useSnapshot } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';

/** Keeps scheduled due-date notifications in step with the ledger, and opens the right screen when one is tapped. */
export function NotificationSync() {
  const { loans } = useSnapshot();
  const people = useLedger((s) => s.people);
  const settings = useLedger((s) => s.settings);
  const bills = useMoney((s) => s.bills);
  const expenses = useMoney((s) => s.expenses);
  const darts = useMoney((s) => s.darts);
  const peopleMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  useEffect(() => {
    const timer = setTimeout(() => syncNotifications([...loans.values()], peopleMap, settings, bills, expenses, darts), 600);
    return () => clearTimeout(timer);
  }, [loans, peopleMap, settings, bills, expenses, darts]);

  useEffect(() => {
    const open = (url: string | null) => {
      if (!url) return;
      Notifications.clearLastNotificationResponse();
      setTimeout(() => router.push(url as Href), 50);
    };
    open(urlFromResponse(Notifications.getLastNotificationResponse()));
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(urlFromResponse(r)));
    return () => sub.remove();
  }, []);

  return null;
}
