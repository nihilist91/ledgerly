import { create } from 'zustand';
import * as m from '@/db/money';
import { newId } from '@/db/repo';
import { activeTrip, crossedBudgets, monthKey, monthTotals, tripLogged, type BudgetUse } from '@/lib/wallet';
import type { Bill, Budgets, Category, Dart, Expense, Income, Jar, JarMove, ShoppingItem, Trip } from '@/lib/walletTypes';
import { UNLOGGED } from '@/lib/walletTypes';

interface MoneyState extends m.MoneyData {
  ready: boolean;
  init: () => void;
  refresh: () => void;

  /** Returns budgets that this expense just pushed past 80% / 100% (for an in-app warning). */
  addExpense: (input: {
    name: string;
    amount: number;
    category: Category;
    date?: number;
    tripId?: string | null;
    billId?: string | null;
    period?: string | null;
    dartId?: string | null;
    qty?: string | null;
    note?: string | null;
  }) => BudgetUse[];
  updateExpense: (e: Expense) => void;
  removeExpense: (id: string) => void;

  startTrip: (cashStart: number | null) => Trip;
  /** Ends the trip. If cash left is known, money not logged becomes an "unlogged" row. Returns that unlogged amount. */
  endTrip: (tripId: string, cashEnd: number | null) => number;
  updateTrip: (t: Trip) => void;
  removeTrip: (id: string) => void;

  addItem: (name: string, qty?: string | null) => void;
  toggleItem: (id: string, done?: boolean) => void;
  removeItem: (id: string) => void;
  clearDone: () => void;

  saveBill: (b: Omit<Bill, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  saveIncome: (i: Omit<Income, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  removeIncome: (id: string) => void;
  receiveIncome: (income: Income, amount: number, period: string) => void;
  removeReceipt: (id: string) => void;
  saveDart: (d: Omit<Dart, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  removeDart: (id: string) => void;
  payDart: (dart: Dart, amount: number) => BudgetUse[];
  removeBill: (id: string) => void;
  payBill: (bill: Bill, amount: number, period: string) => BudgetUse[];

  setBudget: (key: string, amount: number) => void;

  saveJar: (j: Omit<Jar, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  removeJar: (id: string) => void;
  moveJar: (jarId: string, amount: number, note?: string | null) => void;
  removeMove: (id: string) => void;
}

const empty: m.MoneyData = { expenses: [], trips: [], shopping: [], bills: [], budgets: {} as Budgets, jars: [], jarMoves: [], incomes: [], incomeReceipts: [], darts: [] };

export const useMoney = create<MoneyState>((set, get) => ({
  ...empty,
  ready: false,
  init: () => {
    if (get().ready) return;
    set({ ...m.loadMoney(), ready: true });
  },
  refresh: () => set(m.loadMoney()),

  addExpense: (input) => {
    const now = Date.now();
    const e: Expense = {
      id: newId(),
      name: input.name.trim(),
      amount: input.amount,
      category: input.category,
      date: input.date ?? now,
      tripId: input.tripId ?? null,
      billId: input.billId ?? null,
      period: input.period ?? null,
      dartId: input.dartId ?? null,
      qty: input.qty?.trim() || null,
      note: input.note?.trim() || null,
      createdAt: now,
    };
    const before = monthTotals(get().expenses, monthKey(e.date));
    m.insertExpense(e);
    const data = m.loadMoney();
    set(data);
    return crossedBudgets(get().budgets, before, monthTotals(data.expenses, monthKey(e.date)), e.category);
  },
  updateExpense: (e) => {
    m.insertExpense(e);
    set(m.loadMoney());
  },
  removeExpense: (id) => {
    m.deleteExpense(id);
    set(m.loadMoney());
  },

  startTrip: (cashStart) => {
    const existing = activeTrip(get().trips);
    if (existing) return existing;
    const t: Trip = { id: newId(), startedAt: Date.now(), endedAt: null, cashStart, cashEnd: null, note: null };
    m.insertTrip(t);
    set(m.loadMoney());
    return t;
  },
  endTrip: (tripId, cashEnd) => {
    const t = get().trips.find((x) => x.id === tripId);
    if (!t) return 0;
    const now = Date.now();
    m.insertTrip({ ...t, endedAt: now, cashEnd });
    let unlogged = 0;
    if (t.cashStart !== null && cashEnd !== null) {
      unlogged = t.cashStart - cashEnd - tripLogged(get().expenses, tripId);
      if (unlogged > 0) {
        m.insertExpense({ id: newId(), name: UNLOGGED, amount: unlogged, category: 'food', date: now, tripId, billId: null, period: null, dartId: null, qty: null, note: null, createdAt: now });
      }
    }
    m.clearDoneItems(); // bought items leave the list; forgotten ones stay for next time
    set(m.loadMoney());
    return unlogged;
  },
  updateTrip: (t) => {
    m.insertTrip(t);
    set(m.loadMoney());
  },
  removeTrip: (id) => {
    m.deleteTrip(id);
    set(m.loadMoney());
  },

  addItem: (name, qty = null) => {
    const clean = name.trim();
    if (!clean) return;
    const dup = get().shopping.find((i) => !i.done && i.name.toLowerCase() === clean.toLowerCase());
    if (dup) return;
    m.insertItem({ id: newId(), name: clean, qty: qty?.trim() || null, done: false, createdAt: Date.now(), doneAt: null });
    set({ shopping: m.loadMoney().shopping });
  },
  toggleItem: (id, done) => {
    const i = get().shopping.find((x) => x.id === id);
    if (!i) return;
    const d = done ?? !i.done;
    m.insertItem({ ...i, done: d, doneAt: d ? Date.now() : null });
    set({ shopping: m.loadMoney().shopping });
  },
  removeItem: (id) => {
    m.deleteItem(id);
    set({ shopping: m.loadMoney().shopping });
  },
  clearDone: () => {
    m.clearDoneItems();
    set({ shopping: m.loadMoney().shopping });
  },

  saveBill: (b) => {
    m.upsertBill({ ...b, id: b.id ?? newId(), createdAt: b.createdAt ?? Date.now() });
    set({ bills: m.loadMoney().bills });
  },
  removeBill: (id) => {
    m.deleteBill(id);
    set(m.loadMoney());
  },
  payBill: (bill, amount, period) => get().addExpense({ name: bill.name, amount, category: bill.category, billId: bill.id, period }),

  saveIncome: (i) => {
    m.upsertIncome({ ...i, id: i.id ?? newId(), createdAt: i.createdAt ?? Date.now() });
    set(m.loadMoney());
  },
  removeIncome: (id) => {
    m.deleteIncome(id);
    set(m.loadMoney());
  },
  receiveIncome: (income, amount, period) => {
    const existing = get().incomeReceipts.find((r) => r.incomeId === income.id && r.period === period);
    m.insertReceipt({ id: existing?.id ?? newId(), incomeId: income.id, period, amount, date: Date.now() });
    set(m.loadMoney());
  },
  removeReceipt: (id) => {
    m.deleteReceipt(id);
    set(m.loadMoney());
  },
  saveDart: (d) => {
    m.upsertDart({ ...d, id: d.id ?? newId(), createdAt: d.createdAt ?? Date.now() });
    set(m.loadMoney());
  },
  removeDart: (id) => {
    m.deleteDart(id);
    set(m.loadMoney());
  },
  payDart: (dart, amount) => get().addExpense({ name: dart.name, amount, category: 'debt', dartId: dart.id }),

  setBudget: (key, amount) => {
    m.setBudget(key, amount);
    set({ budgets: m.loadMoney().budgets });
  },

  saveJar: (j) => {
    m.upsertJar({ ...j, id: j.id ?? newId(), createdAt: j.createdAt ?? Date.now() });
    set(m.loadMoney());
  },
  removeJar: (id) => {
    m.deleteJar(id);
    set(m.loadMoney());
  },
  moveJar: (jarId, amount, note = null) => {
    if (!amount) return;
    const mv: JarMove = { id: newId(), jarId, amount, note: note?.trim() || null, date: Date.now() };
    m.insertMove(mv);
    set({ jarMoves: m.loadMoney().jarMoves });
  },
  removeMove: (id) => {
    m.deleteMove(id);
    set({ jarMoves: m.loadMoney().jarMoves });
  },
}));

export const jarBalance = (moves: JarMove[], jarId: string) => moves.filter((x) => x.jarId === jarId).reduce((a, b) => a + b.amount, 0);
export type { ShoppingItem };
