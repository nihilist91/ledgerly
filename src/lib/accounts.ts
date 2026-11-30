import { t } from '@/i18n/core';
import type { Entry, Person } from './types';
import type { Account, AccountMove, Expense, Income, IncomeReceipt, Jar, JarMove } from './walletTypes';
import { UNLOGGED } from './walletTypes';

export type TxnKind = 'expense' | 'income' | 'transfer' | 'adjust' | 'loan' | 'repay' | 'jar';

export interface AccountTxn {
  id: string;
  date: number;
  /** Signed: + money in, − money out. */
  amount: number;
  label: string;
  kind: TxnKind;
  /** Id of the underlying record (for undo/edit). */
  refId: string;
}

export interface AccountData {
  accounts: Account[];
  expenses: Expense[];
  receipts: IncomeReceipt[];
  incomes: Income[];
  moves: AccountMove[];
  jarMoves: JarMove[];
  jars: Jar[];
  entries: Entry[];
  people: Person[];
}

/**
 * Everything that changed one account's balance, newest first.
 * Only movements on/after the account's opening date count — the opening balance already includes older ones.
 */
export function accountTxns(account: Account, d: AccountData): AccountTxn[] {
  const id = account.id;
  const name = (aid: string | null) => d.accounts.find((a) => a.id === aid)?.name ?? '?';
  const out: AccountTxn[] = [];
  for (const e of d.expenses) {
    if (e.accountId !== id) continue;
    out.push({ id: 'e' + e.id, date: e.date, amount: -e.amount, label: e.name === UNLOGGED ? t('trip.unlogged') : e.name, kind: 'expense', refId: e.id });
  }
  for (const r of d.receipts) {
    if (r.accountId !== id) continue;
    out.push({ id: 'r' + r.id, date: r.date, amount: r.amount, label: d.incomes.find((i) => i.id === r.incomeId)?.name ?? t('income.title'), kind: 'income', refId: r.id });
  }
  for (const m of d.moves) {
    if (m.kind === 'adjust') {
      if (m.toId === id) out.push({ id: 'm' + m.id, date: m.date, amount: m.amount, label: m.note || t('accounts.adjustment'), kind: 'adjust', refId: m.id });
      continue;
    }
    if (m.fromId === id) out.push({ id: 'mo' + m.id, date: m.date, amount: -m.amount, label: (m.note ? m.note + ' · ' : '') + '→ ' + name(m.toId), kind: 'transfer', refId: m.id });
    if (m.toId === id) out.push({ id: 'mi' + m.id, date: m.date, amount: m.amount, label: (m.note ? m.note + ' · ' : '') + '← ' + name(m.fromId), kind: 'transfer', refId: m.id });
  }
  for (const j of d.jarMoves) {
    if (j.accountId !== id) continue;
    // Putting money into a jar takes it out of the account, and the other way round.
    out.push({ id: 'j' + j.id, date: j.date, amount: -j.amount, label: '🏆 ' + (d.jars.find((x) => x.id === j.jarId)?.name ?? ''), kind: 'jar', refId: j.id });
  }
  for (const e of d.entries) {
    if (e.accountId !== id || e.kind === 'note' || !e.direction) continue;
    const who = d.people.find((p) => p.id === e.personId)?.name ?? '';
    // lent loan: money out · borrowed loan: money in · repayment to me: in · my repayment: out
    const sign = e.kind === 'loan' ? (e.direction === 'lent' ? -1 : 1) : e.direction === 'lent' ? 1 : -1;
    out.push({
      id: 'l' + e.id,
      date: e.date,
      amount: sign * e.amount,
      label: (e.kind === 'loan' ? (e.direction === 'lent' ? t('add.lent') : t('add.borrowed')) : t('accounts.repayment')) + ' · ' + who,
      kind: e.kind === 'loan' ? 'loan' : 'repay',
      refId: e.id,
    });
  }
  return out.filter((x) => x.date >= account.openingDate).sort((a, b) => b.date - a.date);
}

export function accountBalance(account: Account, d: AccountData) {
  return account.opening + accountTxns(account, d).reduce((s, x) => s + x.amount, 0);
}

export function allBalances(d: AccountData) {
  const map = new Map<string, number>();
  for (const a of d.accounts) map.set(a.id, accountBalance(a, d));
  return map;
}

export function totalBalance(d: AccountData) {
  return d.accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(a, d), 0);
}
