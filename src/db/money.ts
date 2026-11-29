import { db } from './database';
import type { Bill, Budgets, Category, Expense, Jar, JarMove, ShoppingItem, Trip } from '@/lib/walletTypes';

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
  qty: s(r.qty),
  note: s(r.note),
  createdAt: Number(r.created_at),
});
const toTrip = (r: Row): Trip => ({ id: String(r.id), startedAt: Number(r.started_at), endedAt: n(r.ended_at), cashStart: n(r.cash_start), cashEnd: n(r.cash_end), note: s(r.note) });
const toItem = (r: Row): ShoppingItem => ({ id: String(r.id), name: String(r.name), qty: s(r.qty), done: !!r.done, createdAt: Number(r.created_at), doneAt: n(r.done_at) });
const toBill = (r: Row): Bill => ({
  id: String(r.id),
  name: String(r.name),
  amount: Number(r.amount),
  dueDay: Number(r.due_day),
  category: r.category as Category,
  active: !!r.active,
  createdAt: Number(r.created_at),
});
const toJar = (r: Row): Jar => ({ id: String(r.id), name: String(r.name), target: Number(r.target), color: String(r.color), createdAt: Number(r.created_at) });
const toMove = (r: Row): JarMove => ({ id: String(r.id), jarId: String(r.jar_id), amount: Number(r.amount), note: s(r.note), date: Number(r.date) });

export interface MoneyData {
  expenses: Expense[];
  trips: Trip[];
  shopping: ShoppingItem[];
  bills: Bill[];
  budgets: Budgets;
  jars: Jar[];
  jarMoves: JarMove[];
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
  };
}

// ---------- expenses ----------
export function insertExpense(e: Expense) {
  db.runSync(
    `INSERT OR REPLACE INTO expenses (id, name, amount, category, date, trip_id, bill_id, period, qty, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e.id,
    e.name,
    e.amount,
    e.category,
    e.date,
    e.tripId,
    e.billId,
    e.period,
    e.qty,
    e.note,
    e.createdAt,
  );
}
export const deleteExpense = (id: string) => db.runSync('DELETE FROM expenses WHERE id = ?', id);

// ---------- trips ----------
export function insertTrip(t: Trip) {
  db.runSync('INSERT OR REPLACE INTO trips (id, started_at, ended_at, cash_start, cash_end, note) VALUES (?, ?, ?, ?, ?, ?)', t.id, t.startedAt, t.endedAt, t.cashStart, t.cashEnd, t.note);
}
export const deleteTrip = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM expenses WHERE trip_id = ?', id);
    db.runSync('DELETE FROM trips WHERE id = ?', id);
  });

// ---------- shopping list ----------
export function insertItem(i: ShoppingItem) {
  db.runSync('INSERT OR REPLACE INTO shopping_items (id, name, qty, done, created_at, done_at) VALUES (?, ?, ?, ?, ?, ?)', i.id, i.name, i.qty, i.done ? 1 : 0, i.createdAt, i.doneAt);
}
export const deleteItem = (id: string) => db.runSync('DELETE FROM shopping_items WHERE id = ?', id);
export const clearDoneItems = () => db.runSync('DELETE FROM shopping_items WHERE done = 1');

// ---------- bills ----------
export function upsertBill(b: Bill) {
  db.runSync(
    'INSERT OR REPLACE INTO bills (id, name, amount, due_day, category, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    b.id,
    b.name,
    b.amount,
    b.dueDay,
    b.category,
    b.active ? 1 : 0,
    b.createdAt,
  );
}
export const deleteBill = (id: string) => db.runSync('DELETE FROM bills WHERE id = ?', id);

// ---------- budgets ----------
export function setBudget(key: string, amount: number) {
  if (amount > 0) db.runSync('INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)', key, amount);
  else db.runSync('DELETE FROM budgets WHERE category = ?', key);
}

// ---------- jars ----------
export function upsertJar(j: Jar) {
  db.runSync('INSERT OR REPLACE INTO jars (id, name, target, color, created_at) VALUES (?, ?, ?, ?, ?)', j.id, j.name, j.target, j.color, j.createdAt);
}
export const deleteJar = (id: string) => db.runSync('DELETE FROM jars WHERE id = ?', id);
export function insertMove(m: JarMove) {
  db.runSync('INSERT OR REPLACE INTO jar_moves (id, jar_id, amount, note, date) VALUES (?, ?, ?, ?, ?)', m.id, m.jarId, m.amount, m.note, m.date);
}
export const deleteMove = (id: string) => db.runSync('DELETE FROM jar_moves WHERE id = ?', id);

// ---------- backup ----------
/** Must run inside the caller's transaction (repo.importAll). */
export function importMoney(data: Partial<MoneyData>, mode: 'replace' | 'merge') {
  if (mode === 'replace') wipeMoney();
  data.trips?.forEach(insertTrip);
  data.bills?.forEach(upsertBill);
  data.expenses?.forEach(insertExpense);
  data.shopping?.forEach(insertItem);
  Object.entries(data.budgets ?? {}).forEach(([k, v]) => setBudget(k, v));
  data.jars?.forEach(upsertJar);
  data.jarMoves?.forEach(insertMove);
}

export function wipeMoney() {
  db.execSync('DELETE FROM expenses; DELETE FROM trips; DELETE FROM shopping_items; DELETE FROM bills; DELETE FROM budgets; DELETE FROM jar_moves; DELETE FROM jars;');
}
