import { router, type Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Alert, AppState } from 'react-native';
import { t } from '@/i18n/core';
import { formatMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { ACTION_DONE, ACTION_PAID, actionFromResponse, Notifications, syncNotifications, urlFromResponse, type Planned } from '@/lib/notifications';
import { monthRecap } from '@/lib/recap';
import { dartStatus, monthKey, shiftMonth } from '@/lib/wallet';
import { useLedger, useSnapshot } from '@/store/useLedger';
import { useInbox } from '@/store/useInbox';
import { useMoney } from '@/store/useMoney';
import { useNotes } from '@/store/useNotes';

/** Handles the "Paid" / "Done" buttons on notifications. Returns true when the action was applied. */
function applyAction(button: string, action: NonNullable<Planned['action']>): boolean {
  const money = useMoney.getState();
  const currency = useLedger.getState().settings.currency;
  if (button === ACTION_DONE && action.kind === 'note') {
    const note = useNotes.getState().notes.find((n) => n.id === action.id);
    if (note && !note.done) useNotes.getState().save({ id: note.id, done: true });
    haptic.success();
    return true;
  }
  if (button !== ACTION_PAID) return false;
  if (action.kind === 'bill') {
    const bill = money.bills.find((b) => b.id === action.id);
    if (!bill) return false;
    const already = money.expenses.some((e) => e.billId === bill.id && e.period === action.period);
    if (already) {
      router.push('/wallet');
      return true;
    }
    // Variable bills (e.g. electricity) have no usual amount → open the pay sheet to type it.
    if (!bill.amount) {
      router.push(`/wallet?pay=${bill.id}` as Href);
      return true;
    }
    money.payBill(bill, bill.amount, action.period);
    haptic.success();
    router.push('/wallet');
    Alert.alert('✓', t('notif.paidDone', { name: bill.name, amount: formatMoney(bill.amount, currency) }));
    return true;
  }
  if (action.kind === 'dart') {
    const dart = money.darts.find((d) => d.id === action.id);
    if (!dart) return false;
    const st = dartStatus(dart, money.expenses);
    // Only pay if this reminder is still about the next unpaid round (avoids paying twice).
    if (st.nextDue !== null && Math.abs(st.nextDue - action.due) < DAY) {
      money.payDart(dart, dart.contribution);
      haptic.success();
      Alert.alert('✓', t('notif.paidDone', { name: dart.name, amount: formatMoney(dart.contribution, currency) }));
    }
    router.push('/wallet');
    return true;
  }
  return false;
}

/** Keeps scheduled notifications in step with the data, and reacts when one is tapped. */
export function NotificationSync() {
  const { loans } = useSnapshot();
  const people = useLedger((s) => s.people);
  const settings = useLedger((s) => s.settings);
  const bills = useMoney((s) => s.bills);
  const expenses = useMoney((s) => s.expenses);
  const darts = useMoney((s) => s.darts);
  const incomes = useMoney((s) => s.incomes);
  const receipts = useMoney((s) => s.incomeReceipts);
  const notes = useNotes((s) => s.notes);
  const peopleMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  useEffect(() => {
    const timer = setTimeout(() => {
      // Monthly recap: on the 1st at the reminder hour, with this month's numbers as of the last time the app was open.
      const now = Date.now();
      const key = monthKey(now);
      const r = monthRecap(key, { expenses, incomes, receipts });
      const [y, m] = shiftMonth(key, 1).split('-').map(Number);
      const first = new Date(y, m - 1, 1, settings.notifyHour, 0, 0).getTime();
      const extra: Planned[] = [
        {
          at: first,
          title: '📊 ' + t('notif.recapTitle', { month: formatMonth(key) }),
          body: t('notif.recapBody', {
            income: formatMoney(r.income, settings.currency),
            spent: formatMoney(r.spent, settings.currency),
            left: formatMoney(r.income - r.spent, settings.currency),
            top: r.top[0] ? t(`cat.${r.top[0].category}`) : '—',
          }),
          url: `/recap?month=${key}`,
        },
      ];
      syncNotifications([...loans.values()], peopleMap, settings, bills, expenses, darts, notes, extra);
    }, 600);
    return () => clearTimeout(timer);
  }, [loans, peopleMap, settings, bills, expenses, darts, incomes, receipts, notes]);

  useEffect(() => {
    const handle = (resp: Notifications.NotificationResponse | null) => {
      if (!resp) return;
      Notifications.clearLastNotificationResponse();
      const a = actionFromResponse(resp);
      setTimeout(() => {
        const applied = a?.action && a.button !== Notifications.DEFAULT_ACTION_IDENTIFIER ? applyAction(a.button, a.action) : false;
        if (applied) {
          Notifications.dismissNotificationAsync(resp.notification.request.identifier).catch(() => {});
          return;
        }
        const url = urlFromResponse(resp);
        if (url) router.push(url as Href);
      }, 80);
    };
    handle(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  // In-app inbox: keep a copy of every notification that reaches the phone.
  useEffect(() => {
    const { sync, add } = useInbox.getState();
    sync();
    const received = Notifications.addNotificationReceivedListener((n) => add(n));
    const tapped = Notifications.addNotificationResponseReceivedListener((r) => add(r.notification, true));
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') sync();
    });
    return () => {
      received.remove();
      tapped.remove();
      app.remove();
    };
  }, []);

  return null;
}
