import { DAY, startOfDay } from './ledger';
import type { Bill, Budgets, Category, Dart, Expense, Income, IncomeReceipt, Trip } from './walletTypes';
import { UNLOGGED } from './walletTypes';

export const monthKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export function monthStart(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).getTime();
}

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d.getTime());
}

/** Whole months from key a to key b (b − a). */
export function monthDiff(a: string, b: string) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

/** Does something that repeats every `every` months (anchored on `anchor`) happen in month `key`? */
export function isDueMonth(every: number, anchor: string | null, key: string) {
  if (every <= 1 || !anchor) return true;
  return ((monthDiff(anchor, key) % every) + every) % every === 0;
}

/** First month ≥ fromKey in which it happens. */
export function nextDueMonth(every: number, anchor: string | null, fromKey: string) {
  let k = fromKey;
  for (let i = 0; i < 24 && !isDueMonth(every, anchor, k); i++) k = shiftMonth(k, 1);
  return k;
}

/** Same day-of-month, n months later (clamped to the month's length). */
export function addMonths(ts: number, n: number) {
  const d = new Date(ts);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, daysInMonth(monthKey(d.getTime()))));
  return d.getTime();
}

export function daysInMonth(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export interface MonthTotals {
  key: string;
  total: number;
  byCategory: Map<Category, number>;
  souk: number;
}

export function monthTotals(expenses: Expense[], key: string): MonthTotals {
  const byCategory = new Map<Category, number>();
  let total = 0;
  let souk = 0;
  for (const e of expenses) {
    if (monthKey(e.date) !== key) continue;
    total += e.amount;
    if (e.tripId) souk += e.amount;
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  }
  return { key, total, byCategory, souk };
}

export function lastMonths(expenses: Expense[], n: number, fromKey: string) {
  return Array.from({ length: n }, (_, i) => shiftMonth(fromKey, i - (n - 1))).map((k) => ({ key: k, total: monthTotals(expenses, k).total }));
}

/** Spending per day of the given month (index 0 = day 1). */
export function dailyTotals(expenses: Expense[], key: string) {
  const out = new Array(daysInMonth(key)).fill(0) as number[];
  for (const e of expenses) if (monthKey(e.date) === key) out[new Date(e.date).getDate() - 1] += e.amount;
  return out;
}

// ---------- budgets ----------
export interface BudgetUse {
  key: string; // category or 'all'
  limit: number;
  spent: number;
  ratio: number;
  state: 'ok' | 'near' | 'over';
}

export function budgetUsage(budgets: Budgets, totals: MonthTotals): BudgetUse[] {
  return Object.entries(budgets)
    .filter(([, limit]) => limit > 0)
    .map(([key, limit]) => {
      const spent = key === 'all' ? totals.total : totals.byCategory.get(key as Category) ?? 0;
      const ratio = spent / limit;
      return { key, limit, spent, ratio, state: ratio >= 1 ? 'over' : ratio >= 0.8 ? 'near' : 'ok' } as BudgetUse;
    })
    .sort((a, b) => (a.key === 'all' ? -1 : b.key === 'all' ? 1 : b.ratio - a.ratio));
}

/** Budgets that a new expense just pushed across 80% or 100%. */
export function crossedBudgets(budgets: Budgets, before: MonthTotals, after: MonthTotals, category: Category) {
  const prev = new Map(budgetUsage(budgets, before).map((b) => [b.key, b.state]));
  return budgetUsage(budgets, after).filter((b) => (b.key === 'all' || b.key === category) && b.state !== 'ok' && prev.get(b.key) !== b.state);
}

// ---------- bills ----------
export interface BillStatus {
  bill: Bill;
  period: string;
  due: number;
  paid: Expense | undefined;
  daysLeft: number; // negative = overdue
}

export function billDueDate(bill: Bill, period: string) {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(y, m - 1, Math.min(bill.dueDay, daysInMonth(period)), 12);
  return d.getTime();
}

export function billStatus(bill: Bill, expenses: Expense[], now = Date.now()): BillStatus {
  // For bills that repeat every N months, look at this month if it's a due month, otherwise the next one.
  const period = nextDueMonth(bill.everyMonths, bill.anchorMonth, monthKey(now));
  const due = billDueDate(bill, period);
  const paid = expenses.find((e) => e.billId === bill.id && e.period === period);
  return { bill, period, due, paid, daysLeft: Math.round((startOfDay(due) - startOfDay(now)) / DAY) };
}

// ---------- income ----------
export interface IncomeStatus {
  income: Income;
  period: string; // this month if due, else the next month it arrives
  dueThisMonth: boolean;
  expectedDate: number;
  receipt: IncomeReceipt | undefined;
}

export function incomeStatus(income: Income, receipts: IncomeReceipt[], now = Date.now()): IncomeStatus {
  const thisKey = monthKey(now);
  const dueThisMonth = isDueMonth(income.everyMonths, income.anchorMonth, thisKey);
  const period = dueThisMonth ? thisKey : nextDueMonth(income.everyMonths, income.anchorMonth, thisKey);
  const [y, m] = period.split('-').map(Number);
  const expectedDate = new Date(y, m - 1, Math.min(income.day, daysInMonth(period)), 12).getTime();
  return { income, period, dueThisMonth, expectedDate, receipt: receipts.find((r) => r.incomeId === income.id && r.period === period) };
}

/** Income for a month: what actually arrived, and what's expected (received amounts + usual amounts still to come). */
export function monthIncome(incomes: Income[], receipts: IncomeReceipt[], key: string) {
  const received = receipts.filter((r) => r.period === key).reduce((s, r) => s + r.amount, 0);
  let expected = 0;
  for (const inc of incomes) {
    if (!inc.active || !isDueMonth(inc.everyMonths, inc.anchorMonth, key)) continue;
    const r = receipts.find((x) => x.incomeId === inc.id && x.period === key);
    expected += r ? r.amount : inc.amount;
  }
  // Receipts for incomes that were later deleted/paused still count.
  const orphan = receipts.filter((r) => r.period === key && !incomes.some((i) => i.active && i.id === r.incomeId)).reduce((s, r) => s + r.amount, 0);
  return { received, expected: expected + orphan };
}

// ---------- Dart (rotating savings circle) ----------
export interface DartStatus {
  dart: Dart;
  paidCount: number;
  paidAmount: number;
  left: number; // contributions still to make
  leftAmount: number;
  nextDue: number | null;
  endDate: number;
  done: boolean;
}

export function dartStatus(dart: Dart, expenses: Expense[]): DartStatus {
  const paid = expenses.filter((e) => e.dartId === dart.id);
  const paidCount = paid.length;
  const left = Math.max(0, dart.paymentsAtSetup - paidCount);
  return {
    dart,
    paidCount,
    paidAmount: paid.reduce((s, e) => s + e.amount, 0),
    left,
    leftAmount: left * dart.contribution,
    nextDue: left > 0 ? addMonths(dart.firstDue, paidCount * dart.everyMonths) : null,
    endDate: addMonths(dart.firstDue, Math.max(0, dart.paymentsAtSetup - 1) * dart.everyMonths),
    done: left === 0,
  };
}

// ---------- trips & price memory ----------
export function tripSpent(expenses: Expense[], tripId: string) {
  return expenses.filter((e) => e.tripId === tripId).reduce((s, e) => s + e.amount, 0);
}

export function tripLogged(expenses: Expense[], tripId: string) {
  return expenses.filter((e) => e.tripId === tripId && e.name !== UNLOGGED).reduce((s, e) => s + e.amount, 0);
}

export function activeTrip(trips: Trip[]) {
  return trips.find((t) => t.endedAt === null);
}

export const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** "2 kg" → {n: 2, unit: 'kg'}, "3" → {n: 3, unit: ''}, "½ kg" / "" → null */
export function parseQty(q: string | null | undefined): { n: number; unit: string } | null {
  if (!q) return null;
  const m = q.trim().replace(',', '.').match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return n > 0 ? { n, unit: m[2].trim() } : null;
}

export interface PricePoint {
  amount: number;
  qty: string | null;
  unitPrice: number | null; // minor units per unit
  unit: string;
  date: number;
}

export function pricePoint(e: Expense): PricePoint {
  const q = parseQty(e.qty);
  return { amount: e.amount, qty: e.qty, unitPrice: q ? Math.round(e.amount / q.n) : null, unit: q?.unit ?? '', date: e.date };
}

/** Most recent purchases of an item, newest first. */
export function priceHistory(expenses: Expense[], name: string, exceptId?: string): PricePoint[] {
  const key = normName(name);
  return expenses
    .filter((e) => e.tripId && e.id !== exceptId && normName(e.name) === key)
    .sort((a, b) => b.date - a.date)
    .map(pricePoint);
}

/** Compares a purchase with the previous one of the same item. Positive = more expensive. */
export function priceChange(current: PricePoint, previous: PricePoint | undefined): number | null {
  if (!previous) return null;
  const a = current.unitPrice ?? (current.qty ? null : current.amount);
  const b = previous.unitPrice ?? (previous.qty ? null : previous.amount);
  if (a === null || b === null || b === 0) return null;
  if (current.unit !== previous.unit) return null;
  return (a - b) / b;
}

/** Items bought most often (for one-tap staples), excluding what's already on the list. */
export function frequentItems(expenses: Expense[], exclude: Set<string>, limit = 12) {
  const counts = new Map<string, { name: string; n: number; last: number }>();
  for (const e of expenses) {
    if (!e.tripId || e.name === UNLOGGED) continue;
    const k = normName(e.name);
    if (exclude.has(k)) continue;
    const c = counts.get(k) ?? { name: e.name.trim(), n: 0, last: 0 };
    c.n++;
    c.last = Math.max(c.last, e.date);
    counts.set(k, c);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, limit).map((c) => c.name);
}
