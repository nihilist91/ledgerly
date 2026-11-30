import { monthIncome, monthKey, monthTotals, shiftMonth } from './wallet';
import type { Category, Expense, Income, IncomeReceipt, JarMove } from './walletTypes';
import { UNLOGGED } from './walletTypes';

export interface MonthRecap {
  key: string;
  /** Income marked received; falls back to the expected amount when nothing was marked. */
  income: number;
  incomeIsEstimate: boolean;
  spent: number;
  prevSpent: number;
  top: { category: Category; amount: number }[];
  souk: number;
  soukTrips: number;
  biggest: Expense | null;
  billsPaid: number;
  debtPaid: number;
  saved: number; // into savings jars (net)
  days: number; // days of spending data
}

export function monthRecap(key: string, data: { expenses: Expense[]; incomes: Income[]; receipts: IncomeReceipt[]; jarMoves?: JarMove[] }): MonthRecap {
  const totals = monthTotals(data.expenses, key);
  const inc = monthIncome(data.incomes, data.receipts, key);
  const mine = data.expenses.filter((e) => monthKey(e.date) === key);
  const biggest = mine.filter((e) => e.name !== UNLOGGED && !e.tripId).sort((a, b) => b.amount - a.amount)[0] ?? null;
  return {
    key,
    income: inc.received || inc.expected,
    incomeIsEstimate: !inc.received && inc.expected > 0,
    spent: totals.total,
    prevSpent: monthTotals(data.expenses, shiftMonth(key, -1)).total,
    top: [...totals.byCategory.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
    souk: totals.souk,
    soukTrips: new Set(mine.filter((e) => e.tripId).map((e) => e.tripId)).size,
    biggest,
    billsPaid: mine.filter((e) => e.billId).length,
    debtPaid: mine.filter((e) => e.category === 'debt').reduce((s, e) => s + e.amount, 0),
    saved: (data.jarMoves ?? []).filter((m) => monthKey(m.date) === key).reduce((s, m) => s + m.amount, 0),
    days: new Set(mine.map((e) => new Date(e.date).getDate())).size,
  };
}
