import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '@/i18n/core';
import { firstName } from './format';
import { DAY, startOfDay } from './ledger';
import { formatMoney } from './money';
import type { LoanView, Person, Settings } from './types';
import { billDueDate, dartStatus, isDueMonth, monthKey, shiftMonth } from './wallet';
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

interface Planned {
  at: number;
  title: string;
  body: string;
  url: string;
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
      out.push({ at: at(due - 2 * DAY, settings.notifyHour), title: '🧾 ' + t('notif.billSoonTitle', { name: b.name }) + amt, body: t('notif.billBody'), url: '/wallet' });
      out.push({ at: at(due, settings.notifyHour), title: '🧾 ' + t('notif.billTodayTitle', { name: b.name }) + amt, body: t('notif.billBody'), url: '/wallet' });
    }
  }
  // Dart: 3 days before and on the day of the next contribution.
  for (const d of darts) {
    if (!d.active) continue;
    const st = dartStatus(d, expenses);
    if (!st.nextDue) continue;
    const amt = formatMoney(d.contribution, settings.currency);
    const left = t('notif.dartLeft', { n: st.left });
    out.push({ at: at(st.nextDue - 3 * DAY, settings.notifyHour), title: '🔄 ' + t('notif.dartSoonTitle', { name: d.name, amount: amt }), body: left, url: '/wallet' });
    out.push({ at: at(st.nextDue, settings.notifyHour), title: '🔄 ' + t('notif.dartTodayTitle', { name: d.name, amount: amt }), body: left, url: '/wallet' });
  }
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
) {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!settings.notifications || !(await hasNotificationPermission())) return;
      await ensureChannel();
      for (const n of planNotifications(loans, people, settings, Date.now(), bills, expenses, darts)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: n.title, body: n.body, data: { url: n.url } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL_ID },
        });
      }
    })
    .catch(() => {});
  return queue;
}

export function urlFromResponse(r: Notifications.NotificationResponse | null): string | null {
  const url = r?.notification.request.content.data?.url;
  return typeof url === 'string' ? url : null;
}

export { Notifications };
