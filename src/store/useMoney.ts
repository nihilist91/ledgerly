import { create } from 'zustand';
import * as m from '@/db/money';
import { newId } from '@/db/repo';
import { activeTrip, crossedBudgets, monthKey, monthTotals, tripLogged, type BudgetUse } from '@/lib/wallet';
import type { Account, Bill, Budgets, Category, Dart, Expense, Income, Jar, JarMove, Regular, ShoppingItem, Trip } from '@/lib/walletTypes';
import { UNLOGGED } from '@/lib/walletTypes';
import { t as tr } from '@/i18n/core';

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
    regularId?: string | null;
    accountId?: string | null;
    qty?: string | null;
    note?: string | null;
  }) => BudgetUse[];
  updateExpense: (e: Expense) => void;
  removeExpense: (id: string) => void;

  startTrip: (cashStart: number | null, accountId?: string | null) => Trip;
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
  receiveIncome: (income: Income, amount: number, period: string, accountId?: string | null) => void;
  removeReceipt: (id: string) => void;
  saveDart: (d: Omit<Dart, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  removeDart: (id: string) => void;
  payDart: (dart: Dart, amount: number, accountId?: string | null) => BudgetUse[];
  saveRegular: (r: Omit<Regular, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => Regular;
  removeRegular: (id: string) => void;
  payRegular: (r: Regular, amount: number, accountId?: string | null, note?: string | null) => BudgetUse[];
  saveAccount: (a: Omit<Account, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => Account;
  removeAccount: (id: string) => void;
  /** Move money between two accounts (e.g. ATM withdrawal: bank → cash). */
  transfer: (fromId: string, toId: string, amount: number, note?: string | null, date?: number) => void;
  /** Records a correction so the app balance equals the real one. */
  setRealBalance: (accountId: string, delta: number, note?: string | null) => void;
  removeAccountMove: (id: string) => void;
  removeBill: (id: string) => void;
  payBill: (bill: Bill, amount: number, period: string, accountId?: string | null) => BudgetUse[];

  setBudget: (key: string, amount: number) => void;

  saveJar: (j: Omit<Jar, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void;
  removeJar: (id: string) => void;
  moveJar: (jarId: string, amount: number, note?: string | null, accountId?: string | null) => void;
  removeMove: (id: string) => void;
}

/** The bank → Cash withdrawal created when a souk trip starts from a bank account. */
const tripMoveId = (tripId: string) => `trip:${tripId}`;

const empty: m.MoneyData = {
  expenses: [],
  trips: [],
  shopping: [],
  bills: [],
  budgets: {} as Budgets,
  jars: [],
  jarMoves: [],
  incomes: [],
  incomeReceipts: [],
  darts: [],
  accounts: [],
  accountMoves: [],
  regulars: [],
};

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
      regularId: input.regularId ?? null,
      accountId: input.accountId ?? null,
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

  startTrip: (cashStart, accountId = null) => {
    const existing = activeTrip(get().trips);
    if (existing) return existing;
    const now = Date.now();
    const id = newId();
    let tripAccount = accountId;
    // Cash taken from a bank = an ATM withdrawal: the bank goes down now, the trip spends from Cash,
    // and whatever comes back home stays in Cash.
    const from = get().accounts.find((a) => a.id === accountId);
    if (from && from.kind !== 'cash' && cashStart && cashStart > 0) {
      let cash = get().accounts.find((a) => a.kind === 'cash' && !a.archived);
      if (!cash) {
        cash = { id: newId(), name: tr('accounts.cash'), kind: 'cash', color: '#12A27A', opening: 0, openingDate: now, archived: false, createdAt: now };
        m.upsertAccount(cash);
      }
      m.insertAccountMove({ id: tripMoveId(id), kind: 'transfer', fromId: from.id, toId: cash.id, amount: cashStart, note: tr('trip.withdrawNote'), date: now, createdAt: now });
      tripAccount = cash.id;
    }
    const t: Trip = { id, startedAt: now, endedAt: null, cashStart, cashEnd: null, note: null, accountId: tripAccount };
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
        m.insertExpense({
          id: newId(),
          name: UNLOGGED,
          amount: unlogged,
          category: 'food',
          date: now,
          tripId,
          billId: null,
          period: null,
          dartId: null,
          accountId: t.accountId ?? null,
          qty: null,
          note: null,
          createdAt: now,
        });
      }
    }
    m.clearDoneItems(); // bought items leave the list; forgotten ones stay for next time
    set(m.loadMoney());
    return unlogged;
  },
  updateTrip: (t) => {
    m.insertTrip(t);
    // Keep the ATM withdrawal of this trip equal to the cash taken.
    const move = get().accountMoves.find((x) => x.id === tripMoveId(t.id));
    if (move && t.cashStart && t.cashStart !== move.amount) m.insertAccountMove({ ...move, amount: t.cashStart });
    set(m.loadMoney());
  },
  removeTrip: (id) => {
    m.deleteTrip(id);
    m.deleteAccountMove(tripMoveId(id));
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
  payBill: (bill, amount, period, accountId = null) => get().addExpense({ name: bill.name, amount, category: bill.category, billId: bill.id, period, accountId }),

  saveIncome: (i) => {
    m.upsertIncome({ ...i, id: i.id ?? newId(), createdAt: i.createdAt ?? Date.now() });
    set(m.loadMoney());
  },
  removeIncome: (id) => {
    m.deleteIncome(id);
    set(m.loadMoney());
  },
  receiveIncome: (income, amount, period, accountId = null) => {
    const existing = get().incomeReceipts.find((r) => r.incomeId === income.id && r.period === period);
    m.insertReceipt({ id: existing?.id ?? newId(), incomeId: income.id, period, amount, date: Date.now(), accountId });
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
  payDart: (dart, amount, accountId = null) => get().addExpense({ name: dart.name, amount, category: 'debt', dartId: dart.id, accountId }),
  saveRegular: (r) => {
    const reg: Regular = { ...r, id: r.id ?? newId(), createdAt: r.createdAt ?? Date.now() };
    m.upsertRegular(reg);
    set(m.loadMoney());
    return reg;
  },
  removeRegular: (id) => {
    m.deleteRegular(id);
    set(m.loadMoney());
  },
  payRegular: (r, amount, accountId = null, note = null) => get().addExpense({ name: r.name, amount, category: r.category, regularId: r.id, accountId, note }),
  saveAccount: (a) => {
    const acc: Account = { ...a, id: a.id ?? newId(), createdAt: a.createdAt ?? Date.now() };
    m.upsertAccount(acc);
    set(m.loadMoney());
    return acc;
  },
  removeAccount: (id) => {
    m.deleteAccount(id);
    set(m.loadMoney());
  },
  transfer: (fromId, toId, amount, note = null, date = Date.now()) => {
    if (!amount || fromId === toId) return;
    m.insertAccountMove({ id: newId(), kind: 'transfer', fromId, toId, amount, note: note?.trim() || null, date, createdAt: Date.now() });
    set({ accountMoves: m.loadMoney().accountMoves });
  },
  setRealBalance: (accountId, delta, note = null) => {
    if (!delta) return;
    const now = Date.now();
    m.insertAccountMove({ id: newId(), kind: 'adjust', fromId: null, toId: accountId, amount: delta, note: note?.trim() || null, date: now, createdAt: now });
    set({ accountMoves: m.loadMoney().accountMoves });
  },
  removeAccountMove: (id) => {
    m.deleteAccountMove(id);
    set({ accountMoves: m.loadMoney().accountMoves });
  },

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
  moveJar: (jarId, amount, note = null, accountId = null) => {
    if (!amount) return;
    const mv: JarMove = { id: newId(), jarId, amount, note: note?.trim() || null, date: Date.now(), accountId };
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
