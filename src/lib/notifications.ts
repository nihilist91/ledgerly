import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/i18n/core';
import { firstName } from './format';
import { DAY, startOfDay } from './ledger';
import { formatMoney } from './money';
import type { LoanView, Person, Settings } from './types';
import { billDueDate, dartStatus, isDueMonth, monthKey, shiftMonth } from './wallet';
import type { Note } from './noteTypes';
import type { Bill, Dart, Expense } from './walletTypes';

const CHANNEL_ID = 'due-dates';
/** Android caps pending alarms per app; stay well below it. */
const MAX_SCHEDULED = 60;
/** Overdue nudges are sent this many days after the due date. */
const OVERDUE_NUDGES = [3, 7, 14];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Notification categories = the buttons shown under a notification. Re-registered on each sync (language may change). */
export const CAT_PAY = 'ledgerly-pay';
export const CAT_DONE = 'ledgerly-done';
export const ACTION_PAID = 'PAID';
export const ACTION_DONE = 'DONE';

async function ensureCategories() {
  await Notifications.setNotificationCategoryAsync(CAT_PAY, [
    { identifier: ACTION_PAID, buttonTitle: '✓ ' + t('notif.actionPaid'), options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(CAT_DONE, [
    { identifier: ACTION_DONE, buttonTitle: '✓ ' + t('notif.actionDone'), options: { opensAppToForeground: true } },
  ]);
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t('notif.channel'),
    description: t('notif.channelDesc'),
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 120, 180],
    lightColor: '#43D3A4',
  });
}

export async function hasNotificationPermission() {
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

/** Asks only if the user hasn't answered yet; returns whether we may notify. */
export async function requestNotificationPermission(): Promise<boolean> {
  await ensureChannel(); // Android 13+ needs a channel before the prompt appears
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export interface Planned {
  at: number;
  title: string;
  body: string;
  url: string;
  /** Adds a "Paid" / "Done" button. */
  category?: string;
  /** What the button acts on. */
  action?: { kind: 'bill'; id: string; period: string } | { kind: 'dart'; id: string; due: number } | { kind: 'note'; id: string };
}

function at(dayTs: number, hour: number) {
  const d = new Date(startOfDay(dayTs));
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

export function planNotifications(
  loans: LoanView[],
  people: Map<string, Person>,
  settings: Settings,
  now = Date.now(),
  bills: Bill[] = [],
  expenses: Expense[] = [],
  darts: Dart[] = [],
  notes: Note[] = [],
  extra: Planned[] = [],
): Planned[] {
  const out: Planned[] = [];
  for (const l of loans) {
    if (l.status === 'settled' || l.dueDate === null) continue;
    const p = people.get(l.personId);
    if (!p) continue;
    const first = firstName(p.name);
    const amt = formatMoney(l.remaining, settings.currency);
    const what = l.note ? ` (${l.note})` : '';
    const lent = l.direction === 'lent';
    const remindUrl = `/remind?personId=${p.id}&loanId=${l.id}`;
    const personUrl = `/person/${p.id}`;

    // Day before — only for money I owe, so I can prepare it.
    if (!lent) {
      out.push({
        at: at(l.dueDate - DAY, settings.notifyHour),
        title: '🗓️ ' + t('notif.oweTomorrowTitle', { amount: amt, name: first }),
        body: t('notif.oweTomorrowBody', { name: first }) + what,
        url: personUrl,
      });
    }
    // Due day.
    out.push({
      at: at(l.dueDate, settings.notifyHour),
      title: lent ? '💸 ' + t('notif.lentDueTitle', { amount: amt, name: first }) : '🗓️ ' + t('notif.oweDueTitle', { amount: amt, name: first }),
      body: (lent ? t('notif.lentDueBody') : t('notif.oweDueBody', { name: first })) + what,
      url: lent ? remindUrl : personUrl,
    });
    // Overdue nudges.
    for (const d of OVERDUE_NUDGES) {
      out.push({
        at: at(l.dueDate + d * DAY, settings.notifyHour),
        title: '⏰ ' + (lent ? t('notif.lentLateTitle', { amount: amt, name: first, n: d }) : t('notif.oweLateTitle', { amount: amt, name: first, n: d })),
        body: (lent ? t('notif.lentLateBody') : t('notif.oweLateBody', { name: first })) + what,
        url: lent ? remindUrl : personUrl,
      });
    }
  }
  // Bills: 2 days before and on the due day, for this month and next, unless already paid.
  for (const b of bills) {
    if (!b.active) continue;
    const months = [0, 1, 2, 3].map((i) => shiftMonth(monthKey(now), i)).filter((k) => isDueMonth(b.everyMonths ?? 1, b.anchorMonth ?? null, k)).slice(0, 2);
    for (const period of months) {
      if (expenses.some((e) => e.billId === b.id && e.period === period)) continue;
      const due = billDueDate(b, period);
      const amt = b.amount ? ' · ' + formatMoney(b.amount, settings.currency) : '';
      const action = { kind: 'bill' as const, id: b.id, period };
      const url = `/wallet?pay=${b.id}`;
      out.push({ at: at(due - 2 * DAY, settings.notifyHour), title: '🧾 ' + t('notif.billSoonTitle', { name: b.name }) + amt, body: t('notif.billBody'), url, category: CAT_PAY, action });
      out.push({ at: at(due, settings.notifyHour), title: '🧾 ' + t('notif.billTodayTitle', { name: b.name }) + amt, body: t('notif.billBody'), url, category: CAT_PAY, action });
    }
  }
  // Dart: 3 days before and on the day of the next contribution.
  for (const d of darts) {
    if (!d.active) continue;
    const st = dartStatus(d, expenses);
    if (!st.nextDue) continue;
    const amt = formatMoney(d.contribution, settings.currency);
    const left = t('notif.dartLeft', { n: st.left });
    const action = { kind: 'dart' as const, id: d.id, due: st.nextDue };
    out.push({ at: at(st.nextDue - 3 * DAY, settings.notifyHour), title: '🔄 ' + t('notif.dartSoonTitle', { name: d.name, amount: amt }), body: left, url: '/wallet', category: CAT_PAY, action });
    out.push({ at: at(st.nextDue, settings.notifyHour), title: '🔄 ' + t('notif.dartTodayTitle', { name: d.name, amount: amt }), body: left, url: '/wallet', category: CAT_PAY, action });
  }
  // Notes & to-dos with a reminder.
  for (const n of notes) {
    if (n.done || !n.remindAt) continue;
    const open = n.items.filter((i) => i.text.trim() && !i.done);
    const title = n.title.trim() || n.body.trim().split('\n')[0] || open[0]?.text || t('notes.untitled');
    const body = open.length ? open.slice(0, 4).map((i) => '☐ ' + i.text).join('\n') : n.body.trim().slice(0, 140) || t('notif.noteBody');
    out.push({ at: n.remindAt, title: '📝 ' + title, body, url: `/note?id=${n.id}`, category: CAT_DONE, action: { kind: 'note', id: n.id } });
  }
  out.push(...extra);
  return out
    .filter((n) => n.at > now + 60_000)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_SCHEDULED);
}

let queue: Promise<void> = Promise.resolve();

/** Rebuilds the whole schedule from current data. Serialised so overlapping calls can't interleave. */
export function syncNotifications(
  loans: LoanView[],
  people: Map<string, Person>,
  settings: Settings,
  bills: Bill[] = [],
  expenses: Expense[] = [],
  darts: Dart[] = [],
  notes: Note[] = [],
  extra: Planned[] = [],
) {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!settings.notifications || !(await hasNotificationPermission())) return;
      await ensureChannel();
      await ensureCategories().catch(() => {});
      for (const n of planNotifications(loans, people, settings, Date.now(), bills, expenses, darts, notes, extra)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: n.title, body: n.body, data: { url: n.url, action: n.action ?? null }, categoryIdentifier: n.category },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL_ID },
        });
      }
    })
    .catch(() => {});
  return queue;
}

export function actionFromResponse(r: Notifications.NotificationResponse | null): { button: string; action: Planned['action'] | null } | null {
  if (!r) return null;
  const action = (r.notification.request.content.data?.action ?? null) as Planned['action'] | null;
  return { button: r.actionIdentifier, action };
}

export function urlFromResponse(r: Notifications.NotificationResponse | null): string | null {
  const url = r?.notification.request.content.data?.url;
  return typeof url === 'string' ? url : null;
}

export { Notifications };
