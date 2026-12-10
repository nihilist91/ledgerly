import { DAY } from './ledger';
import { monthKey } from './wallet';
import type { Expense, Regular } from './walletTypes';

export interface RegularStats {
  regular: Regular;
  payments: Expense[]; // newest first
  count: number;
  total: number;
  monthCount: number;
  monthTotal: number;
  lastAt: number | null;
  daysSince: number | null;
  /** Average days between two payments (needs at least 2). */
  avgGap: number | null;
  /** Pot only: estimated date of the next top-up, from the usual gap. */
  nextAround: number | null;
  /** Pot only: what the pot costs you per day, from the usual gap. */
  perDay: number | null;
}

export function regularStats(regular: Regular, expenses: Expense[], now = Date.now()): RegularStats {
  const payments = expenses.filter((e) => e.regularId === regular.id).sort((a, b) => b.date - a.date);
  const month = monthKey(now);
  const inMonth = payments.filter((e) => monthKey(e.date) === month);
  const lastAt = payments[0]?.date ?? null;
  let avgGap: number | null = null;
  if (payments.length >= 2) {
    const span = payments[0].date - payments[payments.length - 1].date;
    avgGap = Math.max(1, Math.round(span / DAY / (payments.length - 1)));
  }
  const isPot = regular.kind === 'pot';
  const lastAmount = payments[0]?.amount ?? regular.amount;
  return {
    regular,
    payments,
    count: payments.length,
    total: payments.reduce((s, e) => s + e.amount, 0),
    monthCount: inMonth.length,
    monthTotal: inMonth.reduce((s, e) => s + e.amount, 0),
    lastAt,
    daysSince: lastAt === null ? null : Math.max(0, Math.floor((now - lastAt) / DAY)),
    avgGap,
    nextAround: isPot && lastAt !== null && avgGap ? lastAt + avgGap * DAY : null,
    perDay: isPot && avgGap ? Math.round(lastAmount / avgGap) : null,
  };
}
