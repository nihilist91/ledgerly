import { t } from '@/i18n/core';
import { formatDate, formatMonth } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import { billStatus, dartStatus, monthIncome, monthKey, monthTotals } from '@/lib/wallet';
import { useLedger } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';

export interface WidgetData {
  month: string;
  leftLabel: string;
  left: string;
  negative: boolean;
  sub: string;
  next: string | null;
  listTitle: string;
  items: string[];
  more: number;
  empty: string;
}

/** Everything the widget shows, computed from the same SQLite data as the app (works in the headless widget task too). */
export function widgetData(): WidgetData {
  const ledger = useLedger.getState();
  const money = useMoney.getState();
  ledger.init();
  money.init();
  const { currency } = useLedger.getState().settings;
  const { expenses, incomes, incomeReceipts, shopping, bills, darts } = useMoney.getState();
  const now = Date.now();
  const key = monthKey(now);
  const spent = monthTotals(expenses, key).total;
  const inc = monthIncome(incomes, incomeReceipts, key);
  const base = Math.max(inc.received, inc.expected);
  const left = base - spent;

  // Next thing to pay: the soonest unpaid bill or Dart contribution.
  const upcoming: { at: number; label: string }[] = [];
  for (const b of bills.filter((x) => x.active)) {
    const s = billStatus(b, expenses, now);
    if (!s.paid) upcoming.push({ at: s.due, label: `${b.name}${b.amount ? ' · ' + formatMoney(b.amount, currency) : ''}` });
  }
  for (const d of darts.filter((x) => x.active)) {
    const s = dartStatus(d, expenses);
    if (s.nextDue) upcoming.push({ at: s.nextDue, label: `${d.name} · ${formatMoney(d.contribution, currency)}` });
  }
  upcoming.sort((a, b) => a.at - b.at);
  const next = upcoming[0] ? `${formatDate(upcoming[0].at)} · ${upcoming[0].label}` : null;

  const pending = shopping.filter((i) => !i.done);
  return {
    month: formatMonth(key),
    leftLabel: t('income.left'),
    left: formatMoney(left, currency),
    negative: left < 0,
    sub: `${t('recap.spent')} ${formatMoney(spent, currency)}${base ? ` / ${formatMoney(base, currency)}` : ''}`,
    next,
    listTitle: t('souk.list'),
    items: pending.slice(0, 4).map((i) => (i.qty ? `${i.name} · ${i.qty}` : i.name)),
    more: Math.max(0, pending.length - 4),
    empty: t('widget.emptyList'),
  };
}
