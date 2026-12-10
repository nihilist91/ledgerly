import { db } from './database';
import type { Account, AccountMove, Bill, Budgets, Category, Dart, Expense, Income, IncomeReceipt, Jar, JarMove, Regular, RegularKind, ShoppingItem, Trip } from '@/lib/walletTypes';

type Row = Record<string, unknown>;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown) => (v === null || v === undefined ? null : String(v));

const toExpense = (r: Row): Expense => ({
  id: String(r.id),
  name: String(r.name),
  amount: Number(r.amount),
  category: r.category as Category,
  date: Number(r.date),
  tripId: s(r.trip_id),
  billId: s(r.bill_id),
  period: s(r.period),
  dartId: s(r.dart_id),
  regularId: s(r.regular_id),
  accountId: s(r.account_id),
  qty: s(r.qty),
  note: s(r.note),
  createdAt: Number(r.created_at),
});
const toTrip = (r: Row): Trip => ({
  id: String(r.id),
  startedAt: Number(r.started_at),
  endedAt: n(r.ended_at),
  cashStart: n(r.cash_start),
  cashEnd: n(r.cash_end),
  note: s(r.note),
  accountId: s(r.account_id),
});
const toItem = (r: Row): ShoppingItem => ({ id: String(r.id), name: String(r.name), qty: s(r.qty), done: !!r.done, createdAt: Number(r.created_at), doneAt: n(r.done_at) });
const toBill = (r: Row): Bill => ({
  id: String(r.id),
  name: String(r.name),
  amount: Number(r.amount),
  dueDay: Number(r.due_day),
  category: r.category as Category,
  active: !!r.active,
  createdAt: Number(r.created_at),
  everyMonths: Number(r.every_months ?? 1) || 1,
  anchorMonth: s(r.anchor_month),
});
const toIncome = (r: Row): Income => ({
  id: String(r.id),
  name: String(r.name),
  amount: Number(r.amount),
  everyMonths: Number(r.every_months) || 1,
  day: Number(r.day),
  anchorMonth: s(r.anchor_month),
  active: !!r.active,
  createdAt: Number(r.created_at),
});
const toReceipt = (r: Row): IncomeReceipt => ({
  id: String(r.id),
  incomeId: String(r.income_id),
  period: String(r.period),
  amount: Number(r.amount),
  date: Number(r.date),
  accountId: s(r.account_id),
});
const toAccount = (r: Row): Account => ({
  id: String(r.id),
  name: String(r.name),
  kind: (r.kind as Account['kind']) ?? 'bank',
  color: String(r.color),
  opening: Number(r.opening),
  openingDate: Number(r.opening_date),
  archived: !!r.archived,
  createdAt: Number(r.created_at),
});
const toAccountMove = (r: Row): AccountMove => ({
  id: String(r.id),
  kind: (r.kind as AccountMove['kind']) ?? 'transfer',
  fromId: s(r.from_id),
  toId: s(r.to_id),
  amount: Number(r.amount),
  note: s(r.note),
  date: Number(r.date),
  createdAt: Number(r.created_at),
});
const toDart = (r: Row): Dart => ({
  id: String(r.id),
  name: String(r.name),
  contribution: Number(r.contribution),
  everyMonths: Number(r.every_months) || 1,
  members: Number(r.members),
  payout: Number(r.payout),
  received: !!r.received,
  payoutDate: n(r.payout_date),
  firstDue: Number(r.first_due),
  paymentsAtSetup: Number(r.payments_at_setup),
  active: !!r.active,
  createdAt: Number(r.created_at),
});
const toRegular = (r: Row): Regular => ({
  id: String(r.id),
  name: String(r.name),
  amount: Number(r.amount),
  category: r.category as Category,
  kind: (r.kind as RegularKind) ?? 'each',
  icon: String(r.icon),
  accountId: s(r.account_id),
  active: !!r.active,
  createdAt: Number(r.created_at),
});
const toJar = (r: Row): Jar => ({ id: String(r.id), name: String(r.name), target: Number(r.target), color: String(r.color), createdAt: Number(r.created_at) });
const toMove = (r: Row): JarMove => ({ id: String(r.id), jarId: String(r.jar_id), amount: Number(r.amount), note: s(r.note), date: Number(r.date), accountId: s(r.account_id) });

export interface MoneyData {
  expenses: Expense[];
  trips: Trip[];
  shopping: ShoppingItem[];
  bills: Bill[];
  budgets: Budgets;
  jars: Jar[];
  jarMoves: JarMove[];
  incomes: Income[];
  incomeReceipts: IncomeReceipt[];
  darts: Dart[];
  accounts: Account[];
  accountMoves: AccountMove[];
  regulars: Regular[];
}

export function loadMoney(): MoneyData {
  const budgets: Budgets = {};
  for (const r of db.getAllSync<Row>('SELECT * FROM budgets')) budgets[String(r.category)] = Number(r.amount);
  return {
    expenses: db.getAllSync<Row>('SELECT * FROM expenses ORDER BY date DESC, created_at DESC').map(toExpense),
    trips: db.getAllSync<Row>('SELECT * FROM trips ORDER BY started_at DESC').map(toTrip),
    shopping: db.getAllSync<Row>('SELECT * FROM shopping_items ORDER BY done ASC, created_at ASC').map(toItem),
    bills: db.getAllSync<Row>('SELECT * FROM bills ORDER BY due_day ASC').map(toBill),
    budgets,
    jars: db.getAllSync<Row>('SELECT * FROM jars ORDER BY created_at ASC').map(toJar),
    jarMoves: db.getAllSync<Row>('SELECT * FROM jar_moves ORDER BY date DESC').map(toMove),
    incomes: db.getAllSync<Row>('SELECT * FROM incomes ORDER BY day ASC').map(toIncome),
    incomeReceipts: db.getAllSync<Row>('SELECT * FROM income_receipts ORDER BY date DESC').map(toReceipt),
    darts: db.getAllSync<Row>('SELECT * FROM darts ORDER BY created_at ASC').map(toDart),
    accounts: db.getAllSync<Row>('SELECT * FROM accounts ORDER BY archived ASC, created_at ASC').map(toAccount),
    accountMoves: db.getAllSync<Row>('SELECT * FROM account_moves ORDER BY date DESC, created_at DESC').map(toAccountMove),
    regulars: db.getAllSync<Row>('SELECT * FROM regulars ORDER BY active DESC, created_at ASC').map(toRegular),
  };
}

// ---------- expenses ----------
export function insertExpense(e: Expense) {
  db.runSync(
    `INSERT INTO expenses (id, name, amount, category, date, trip_id, bill_id, period, dart_id, qty, note, created_at, account_id, regular_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, category = excluded.category, date = excluded.date, trip_id = excluded.trip_id, bill_id = excluded.bill_id, period = excluded.period, dart_id = excluded.dart_id, qty = excluded.qty, note = excluded.note, created_at = excluded.created_at, account_id = excluded.account_id, regular_id = excluded.regular_id`,
    e.id,
    e.name,
    e.amount,
    e.category,
    e.date,
    e.tripId,
    e.billId,
    e.period,
    e.dartId ?? null,
    e.qty,
    e.note,
    e.createdAt,
    e.accountId ?? null,
    e.regularId ?? null,
  );
}
export const deleteExpense = (id: string) => db.runSync('DELETE FROM expenses WHERE id = ?', id);

// ---------- trips ----------
export function insertTrip(t: Trip) {
  db.runSync(
    'INSERT INTO trips (id, started_at, ended_at, cash_start, cash_end, note, account_id) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET started_at = excluded.started_at, ended_at = excluded.ended_at, cash_start = excluded.cash_start, cash_end = excluded.cash_end, note = excluded.note, account_id = excluded.account_id',
    t.id,
    t.startedAt,
    t.endedAt,
    t.cashStart,
    t.cashEnd,
    t.note,
    t.accountId ?? null,
  );
}
export const deleteTrip = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM expenses WHERE trip_id = ?', id);
    db.runSync('DELETE FROM trips WHERE id = ?', id);
  });

// ---------- shopping list ----------
export function insertItem(i: ShoppingItem) {
  db.runSync('INSERT INTO shopping_items (id, name, qty, done, created_at, done_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, qty = excluded.qty, done = excluded.done, created_at = excluded.created_at, done_at = excluded.done_at', i.id, i.name, i.qty, i.done ? 1 : 0, i.createdAt, i.doneAt);
}
export const deleteItem = (id: string) => db.runSync('DELETE FROM shopping_items WHERE id = ?', id);
export const clearDoneItems = () => db.runSync('DELETE FROM shopping_items WHERE done = 1');

// ---------- bills ----------
export function upsertBill(b: Bill) {
  db.runSync(
    'INSERT INTO bills (id, name, amount, due_day, category, active, created_at, every_months, anchor_month) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, due_day = excluded.due_day, category = excluded.category, active = excluded.active, created_at = excluded.created_at, every_months = excluded.every_months, anchor_month = excluded.anchor_month',
    b.id,
    b.name,
    b.amount,
    b.dueDay,
    b.category,
    b.active ? 1 : 0,
    b.createdAt,
    b.everyMonths ?? 1,
    b.anchorMonth ?? null,
  );
}
export const deleteBill = (id: string) => db.runSync('DELETE FROM bills WHERE id = ?', id);

// ---------- income ----------
export function upsertIncome(i: Income) {
  db.runSync(
    'INSERT INTO incomes (id, name, amount, every_months, day, anchor_month, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, every_months = excluded.every_months, day = excluded.day, anchor_month = excluded.anchor_month, active = excluded.active, created_at = excluded.created_at',
    i.id,
    i.name,
    i.amount,
    i.everyMonths,
    i.day,
    i.anchorMonth,
    i.active ? 1 : 0,
    i.createdAt,
  );
}
export const deleteIncome = (id: string) => db.runSync('DELETE FROM incomes WHERE id = ?', id);
export function insertReceipt(r: IncomeReceipt) {
  db.runSync(
    'INSERT INTO income_receipts (id, income_id, period, amount, date, account_id) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET income_id = excluded.income_id, period = excluded.period, amount = excluded.amount, date = excluded.date, account_id = excluded.account_id',
    r.id,
    r.incomeId,
    r.period,
    r.amount,
    r.date,
    r.accountId ?? null,
  );
}
export const deleteReceipt = (id: string) => db.runSync('DELETE FROM income_receipts WHERE id = ?', id);

// ---------- darts ----------
export function upsertDart(d: Dart) {
  db.runSync(
    `INSERT INTO darts (id, name, contribution, every_months, members, payout, received, payout_date, first_due, payments_at_setup, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, contribution = excluded.contribution, every_months = excluded.every_months, members = excluded.members, payout = excluded.payout, received = excluded.received, payout_date = excluded.payout_date, first_due = excluded.first_due, payments_at_setup = excluded.payments_at_setup, active = excluded.active, created_at = excluded.created_at`,
    d.id,
    d.name,
    d.contribution,
    d.everyMonths,
    d.members,
    d.payout,
    d.received ? 1 : 0,
    d.payoutDate,
    d.firstDue,
    d.paymentsAtSetup,
    d.active ? 1 : 0,
    d.createdAt,
  );
}
export const deleteDart = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('UPDATE expenses SET dart_id = NULL WHERE dart_id = ?', id);
    db.runSync('DELETE FROM darts WHERE id = ?', id);
  });

// ---------- regulars ----------
export function upsertRegular(r: Regular) {
  db.runSync(
    'INSERT INTO regulars (id, name, amount, category, kind, icon, account_id, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, amount = excluded.amount, category = excluded.category, kind = excluded.kind, icon = excluded.icon, account_id = excluded.account_id, active = excluded.active, created_at = excluded.created_at',
    r.id,
    r.name,
    r.amount,
    r.category,
    r.kind,
    r.icon,
    r.accountId,
    r.active ? 1 : 0,
    r.createdAt,
  );
}
/** Deleting a regular keeps its payments as normal expenses. */
export const deleteRegular = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('UPDATE expenses SET regular_id = NULL WHERE regular_id = ?', id);
    db.runSync('DELETE FROM regulars WHERE id = ?', id);
  });

// ---------- budgets ----------
export function setBudget(key: string, amount: number) {
  if (amount > 0) db.runSync('INSERT INTO budgets (category, amount) VALUES (?, ?) ON CONFLICT(category) DO UPDATE SET amount = excluded.amount', key, amount);
  else db.runSync('DELETE FROM budgets WHERE category = ?', key);
}

// ---------- jars ----------
export function upsertJar(j: Jar) {
  db.runSync('INSERT INTO jars (id, name, target, color, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, target = excluded.target, color = excluded.color, created_at = excluded.created_at', j.id, j.name, j.target, j.color, j.createdAt);
}
export const deleteJar = (id: string) => db.runSync('DELETE FROM jars WHERE id = ?', id);
export function insertMove(m: JarMove) {
  db.runSync('INSERT INTO jar_moves (id, jar_id, amount, note, date, account_id) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET jar_id = excluded.jar_id, amount = excluded.amount, note = excluded.note, date = excluded.date, account_id = excluded.account_id', m.id, m.jarId, m.amount, m.note, m.date, m.accountId ?? null);
}
export const deleteMove = (id: string) => db.runSync('DELETE FROM jar_moves WHERE id = ?', id);

// ---------- accounts ----------
export function upsertAccount(a: Account) {
  db.runSync(
    'INSERT INTO accounts (id, name, kind, color, opening, opening_date, archived, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, color = excluded.color, opening = excluded.opening, opening_date = excluded.opening_date, archived = excluded.archived, created_at = excluded.created_at',
    a.id,
    a.name,
    a.kind,
    a.color,
    a.opening,
    a.openingDate,
    a.archived ? 1 : 0,
    a.createdAt,
  );
}
/** Deleting an account keeps the expenses etc. but forgets which account they used. */
export const deleteAccount = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('UPDATE regulars SET account_id = NULL WHERE account_id = ?', id);
    for (const tbl of ['expenses', 'income_receipts', 'jar_moves', 'trips', 'entries']) db.runSync(`UPDATE ${tbl} SET account_id = NULL WHERE account_id = ?`, id);
    db.runSync('DELETE FROM account_moves WHERE from_id = ? OR to_id = ?', id, id);
    db.runSync('DELETE FROM accounts WHERE id = ?', id);
  });
export function insertAccountMove(m: AccountMove) {
  db.runSync(
    'INSERT INTO account_moves (id, kind, from_id, to_id, amount, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, from_id = excluded.from_id, to_id = excluded.to_id, amount = excluded.amount, note = excluded.note, date = excluded.date, created_at = excluded.created_at',
    m.id,
    m.kind,
    m.fromId,
    m.toId,
    m.amount,
    m.note,
    m.date,
    m.createdAt,
  );
}
export const deleteAccountMove = (id: string) => db.runSync('DELETE FROM account_moves WHERE id = ?', id);

// ---------- backup ----------
/** Must run inside the caller's transaction (repo.importAll). */
export function importMoney(data: Partial<MoneyData>, mode: 'replace' | 'merge') {
  if (mode === 'replace') wipeMoney();
  data.regulars?.forEach(upsertRegular);
  data.trips?.forEach(insertTrip);
  data.bills?.forEach(upsertBill);
  data.expenses?.forEach(insertExpense);
  data.shopping?.forEach(insertItem);
  Object.entries(data.budgets ?? {}).forEach(([k, v]) => setBudget(k, v));
  data.jars?.forEach(upsertJar);
  data.jarMoves?.forEach(insertMove);
  data.incomes?.forEach(upsertIncome);
  data.incomeReceipts?.forEach(insertReceipt);
  data.darts?.forEach(upsertDart);
  data.accounts?.forEach(upsertAccount);
  data.accountMoves?.forEach(insertAccountMove);
}

export function wipeMoney() {
  db.execSync(
    'DELETE FROM expenses; DELETE FROM trips; DELETE FROM shopping_items; DELETE FROM bills; DELETE FROM budgets; DELETE FROM jar_moves; DELETE FROM jars; DELETE FROM income_receipts; DELETE FROM incomes; DELETE FROM darts; DELETE FROM account_moves; DELETE FROM accounts; DELETE FROM regulars;',
  );
}
