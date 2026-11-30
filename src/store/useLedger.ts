import { useMemo } from 'react';
import { create } from 'zustand';
import * as repo from '@/db/repo';
import { migrate } from '@/db/database';
import { setLang } from '@/i18n/core';
import { allocateFifo, buildLoans, snapshot } from '@/lib/ledger';
import { colorForName } from '@/lib/format';
import type { Direction, Entry, Person, Settings } from '@/lib/types';
import { DEFAULT_SETTINGS } from '@/lib/types';

interface LedgerState {
  ready: boolean;
  people: Person[];
  entries: Entry[];
  settings: Settings;
  init: () => void;
  refresh: () => void;

  addPerson: (input: { name: string; phone?: string | null; avatarUri?: string | null; color?: string }) => Person;
  updatePerson: (p: Person) => void;
  removePerson: (id: string) => void;

  addLoan: (input: { personId: string; direction: Direction; amount: number; note?: string | null; date?: number; dueDate?: number | null; accountId?: string | null }) => Entry;
  /** Batch insert (used by group split). */
  addLoans: (inputs: { personId: string; direction: Direction; amount: number; note?: string | null; date?: number; dueDate?: number | null }[]) => void;
  editLoan: (id: string, patch: Partial<Pick<Entry, 'amount' | 'note' | 'date' | 'dueDate' | 'direction' | 'personId' | 'accountId'>>) => void;
  removeEntry: (id: string) => void;
  addNote: (personId: string, note: string) => void;

  /** Repay one specific loan (clamped to what's left). */
  repayLoan: (loanId: string, amount: number, note?: string | null, accountId?: string | null) => void;
  /** Lump-sum repayment for a person in one direction, spread oldest-first. */
  repayPerson: (personId: string, direction: Direction, amount: number, note?: string | null, accountId?: string | null) => void;
  /** Cancel out mutual debts: both sides are reduced by the smaller balance. */
  netOut: (personId: string) => number;

  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
}

export const useLedger = create<LedgerState>((set, get) => ({
  ready: false,
  people: [],
  entries: [],
  settings: DEFAULT_SETTINGS,

  init: () => {
    if (get().ready) return;
    migrate();
    const settings = repo.loadSettings();
    setLang(settings.lang);
    set({ ready: true, people: repo.listPeople(), entries: repo.listEntries(), settings });
  },
  refresh: () => {
    const settings = repo.loadSettings();
    setLang(settings.lang);
    set({ people: repo.listPeople(), entries: repo.listEntries(), settings });
  },

  addPerson: ({ name, phone = null, avatarUri = null, color }) => {
    const p: Person = { id: repo.newId(), name: name.trim(), phone: phone?.trim() || null, avatarUri, color: color ?? colorForName(name), createdAt: Date.now() };
    repo.upsertPerson(p);
    set({ people: repo.listPeople() });
    return p;
  },
  updatePerson: (p) => {
    repo.upsertPerson(p);
    set({ people: repo.listPeople() });
  },
  removePerson: (id) => {
    repo.deletePerson(id);
    get().refresh();
  },

  addLoan: ({ personId, direction, amount, note = null, date = Date.now(), dueDate = null, accountId = null }) => {
    const e: Entry = { id: repo.newId(), personId, kind: 'loan', direction, amount, note: note?.trim() || null, date, dueDate, loanId: null, createdAt: Date.now(), accountId };
    repo.insertEntry(e);
    set({ entries: repo.listEntries() });
    return e;
  },
  addLoans: (inputs) => {
    const now = Date.now();
    repo.insertEntries(
      inputs
        .filter((i) => i.amount > 0)
        .map((i, k) => ({
          id: repo.newId(),
          personId: i.personId,
          kind: 'loan' as const,
          direction: i.direction,
          amount: i.amount,
          note: i.note?.trim() || null,
          date: i.date ?? now,
          dueDate: i.dueDate ?? null,
          loanId: null,
          createdAt: now + k,
        })),
    );
    set({ entries: repo.listEntries() });
  },
  editLoan: (id, patch) => {
    repo.updateEntry(id, patch);
    set({ entries: repo.listEntries() });
  },
  removeEntry: (id) => {
    repo.deleteEntry(id);
    set({ entries: repo.listEntries() });
  },
  addNote: (personId, note) => {
    const now = Date.now();
    repo.insertEntry({ id: repo.newId(), personId, kind: 'note', direction: null, amount: 0, note: note.trim(), date: now, dueDate: null, loanId: null, createdAt: now });
    set({ entries: repo.listEntries() });
  },

  repayLoan: (loanId, amount, note = null, accountId = null) => {
    const loan = buildLoans(get().entries).get(loanId);
    if (!loan) return;
    const take = Math.min(amount, loan.remaining);
    if (take <= 0) return;
    const now = Date.now();
    repo.insertEntry({
      id: repo.newId(),
      personId: loan.personId,
      kind: 'payment',
      direction: loan.direction,
      amount: take,
      note: note?.trim() || null,
      date: now,
      dueDate: null,
      loanId,
      createdAt: now,
      accountId,
    });
    set({ entries: repo.listEntries() });
  },
  repayPerson: (personId, direction, amount, note = null, accountId = null) => {
    const open = [...buildLoans(get().entries).values()].filter((l) => l.personId === personId && l.status !== 'settled');
    const parts = allocateFifo(open, direction, amount);
    const now = Date.now();
    repo.insertEntries(
      parts.map((p, i) => ({
        id: repo.newId(),
        personId,
        kind: 'payment' as const,
        direction,
        amount: p.amount,
        note: note?.trim() || null,
        date: now,
        dueDate: null,
        loanId: p.loanId,
        createdAt: now + i,
        accountId,
      })),
    );
    set({ entries: repo.listEntries() });
  },
  netOut: (personId) => {
    const open = [...buildLoans(get().entries).values()].filter((l) => l.personId === personId && l.status !== 'settled');
    const owedToMe = open.filter((l) => l.direction === 'lent').reduce((s, l) => s + l.remaining, 0);
    const iOwe = open.filter((l) => l.direction === 'borrowed').reduce((s, l) => s + l.remaining, 0);
    const offset = Math.min(owedToMe, iOwe);
    if (offset <= 0) return 0;
    const now = Date.now();
    const note = 'Netted out (mutual debts cancelled)';
    const rows: Entry[] = [
      ...allocateFifo(open, 'lent', offset).map((p) => ({ ...p, direction: 'lent' as const })),
      ...allocateFifo(open, 'borrowed', offset).map((p) => ({ ...p, direction: 'borrowed' as const })),
    ].map((p, i) => ({ id: repo.newId(), personId, kind: 'payment', direction: p.direction, amount: p.amount, note, date: now, dueDate: null, loanId: p.loanId, createdAt: now + i }));
    repo.insertEntries(rows);
    set({ entries: repo.listEntries() });
    return offset;
  },

  setSetting: (key, value) => {
    if (key === 'lang') setLang(value as Settings['lang']);
    repo.saveSetting(key, value);
    set({ settings: { ...get().settings, [key]: value } });
  },
}));

/** Memoised derived view of the whole ledger. */
export function useSnapshot() {
  const people = useLedger((s) => s.people);
  const entries = useLedger((s) => s.entries);
  return useMemo(() => snapshot(people, entries), [people, entries]);
}

export function useCurrency() {
  return useLedger((s) => s.settings.currency);
}
