import * as Crypto from 'expo-crypto';
import { db } from './database';
import type { Note } from '@/lib/noteTypes';
import { importMoney, loadMoney, wipeMoney, type MoneyData } from './money';
import { listNotes, upsertNote, wipeNotes } from './notes';
import type { Direction, Entry, EntryKind, Person, Settings } from '@/lib/types';
import { DEFAULT_SETTINGS } from '@/lib/types';

type PersonRow = { id: string; name: string; phone: string | null; avatar_uri: string | null; color: string; created_at: number };
type EntryRow = {
  id: string;
  person_id: string;
  kind: EntryKind;
  direction: Direction | null;
  amount: number;
  note: string | null;
  date: number;
  due_date: number | null;
  loan_id: string | null;
  created_at: number;
  account_id?: string | null;
};

const toPerson = (r: PersonRow): Person => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  avatarUri: r.avatar_uri,
  color: r.color,
  createdAt: r.created_at,
});

const toEntry = (r: EntryRow): Entry => ({
  id: r.id,
  personId: r.person_id,
  kind: r.kind,
  direction: r.direction,
  amount: r.amount,
  note: r.note,
  date: r.date,
  dueDate: r.due_date,
  loanId: r.loan_id,
  createdAt: r.created_at,
  accountId: r.account_id ?? null,
});

export const newId = () => Crypto.randomUUID();

// ---------- people ----------
export function listPeople(): Person[] {
  return db.getAllSync<PersonRow>('SELECT * FROM people ORDER BY name COLLATE NOCASE').map(toPerson);
}

export function upsertPerson(p: Person) {
  db.runSync(
    `INSERT INTO people (id, name, phone, avatar_uri, color, created_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone = excluded.phone, avatar_uri = excluded.avatar_uri, color = excluded.color`,
    p.id,
    p.name,
    p.phone,
    p.avatarUri,
    p.color,
    p.createdAt,
  );
}

export function deletePerson(id: string) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM entries WHERE person_id = ? AND kind = ?', id, 'payment');
    db.runSync('DELETE FROM entries WHERE person_id = ?', id);
    db.runSync('DELETE FROM people WHERE id = ?', id);
  });
}

// ---------- entries ----------
export function listEntries(): Entry[] {
  return db.getAllSync<EntryRow>('SELECT * FROM entries ORDER BY date ASC, created_at ASC').map(toEntry);
}

export function insertEntry(e: Entry) {
  db.runSync(
    `INSERT INTO entries (id, person_id, kind, direction, amount, note, date, due_date, loan_id, created_at, account_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e.id,
    e.personId,
    e.kind,
    e.direction,
    e.amount,
    e.note,
    e.date,
    e.dueDate,
    e.loanId,
    e.createdAt,
    e.accountId ?? null,
  );
}

export function insertEntries(list: Entry[]) {
  db.withTransactionSync(() => list.forEach(insertEntry));
}

export function updateEntry(id: string, patch: Partial<Pick<Entry, 'amount' | 'note' | 'date' | 'dueDate' | 'direction' | 'personId' | 'accountId'>>) {
  const cols: string[] = [];
  const vals: (string | number | null)[] = [];
  const map: Record<string, string> = { amount: 'amount', note: 'note', date: 'date', dueDate: 'due_date', direction: 'direction', personId: 'person_id', accountId: 'account_id' };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    cols.push(`${map[k]} = ?`);
    vals.push(v as string | number | null);
  }
  if (!cols.length) return;
  db.withTransactionSync(() => {
    db.runSync(`UPDATE entries SET ${cols.join(', ')} WHERE id = ?`, ...vals, id);
    // keep payments consistent with their loan
    if (patch.direction !== undefined || patch.personId !== undefined) {
      const loan = db.getFirstSync<EntryRow>('SELECT * FROM entries WHERE id = ?', id);
      if (loan?.kind === 'loan') {
        db.runSync('UPDATE entries SET direction = ?, person_id = ? WHERE loan_id = ?', loan.direction, loan.person_id, id);
      }
    }
  });
}

export function deleteEntry(id: string) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM entries WHERE loan_id = ?', id);
    db.runSync('DELETE FROM entries WHERE id = ?', id);
  });
}

// ---------- settings ----------
export function loadSettings(): Settings {
  const rows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    try {
      (s as unknown as Record<string, unknown>)[r.key] = JSON.parse(r.value);
    } catch {
      /* ignore corrupt value */
    }
  }
  return s;
}

export function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  db.runSync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

// ---------- backup ----------
export interface BackupFile {
  app: 'ledgerly';
  version: 1 | 2;
  exportedAt: number;
  settings: Settings;
  people: Person[];
  entries: Entry[];
  /** v2+: souk trips, shopping list, expenses, bills, budgets, savings */
  money?: MoneyData;
  /** v1.4+: notes & to-dos */
  notes?: Note[];
}

export function exportAll(): BackupFile {
  // The Telegram token is a secret: never put it inside a backup file.
  return { app: 'ledgerly', version: 2, exportedAt: Date.now(), settings: { ...loadSettings(), backupToken: '' }, people: listPeople(), entries: listEntries(), money: loadMoney(), notes: listNotes() };
}

export function importAll(data: BackupFile, mode: 'replace' | 'merge') {
  if (data?.app !== 'ledgerly' || !Array.isArray(data.people) || !Array.isArray(data.entries)) {
    throw new Error('This file is not a Ledgerly backup.');
  }
  db.withTransactionSync(() => {
    if (mode === 'replace') {
      db.execSync('DELETE FROM entries; DELETE FROM people;');
    }
    for (const p of data.people) {
      db.runSync(
        'INSERT INTO people (id, name, phone, avatar_uri, color, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone = excluded.phone, avatar_uri = excluded.avatar_uri, color = excluded.color, created_at = excluded.created_at',
        p.id,
        p.name,
        p.phone ?? null,
        p.avatarUri ?? null,
        p.color,
        p.createdAt,
      );
    }
    // loans/notes before payments so FK to loan_id resolves
    const ordered = [...data.entries].sort((a, b) => (a.kind === 'payment' ? 1 : 0) - (b.kind === 'payment' ? 1 : 0));
    for (const e of ordered) {
      db.runSync(
        `INSERT INTO entries (id, person_id, kind, direction, amount, note, date, due_date, loan_id, created_at, account_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET person_id = excluded.person_id, kind = excluded.kind, direction = excluded.direction, amount = excluded.amount, note = excluded.note, date = excluded.date, due_date = excluded.due_date, loan_id = excluded.loan_id, created_at = excluded.created_at, account_id = excluded.account_id`,
        e.id,
        e.personId,
        e.kind,
        e.direction ?? null,
        Math.round(e.amount),
        e.note ?? null,
        e.date,
        e.dueDate ?? null,
        e.loanId ?? null,
        e.createdAt ?? e.date,
        e.accountId ?? null,
      );
    }
    if (data.money) importMoney(data.money, mode);
    else if (mode === 'replace') wipeMoney();
    if (mode === 'replace') wipeNotes();
    data.notes?.forEach(upsertNote);
    if (mode === 'replace' && data.settings) {
      for (const [k, v] of Object.entries(data.settings)) {
        if (k === 'backupToken' || k === 'lastBackupAt') continue; // keep this phone's own backup setup
        db.runSync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, JSON.stringify(v));
      }
    }
  });
}

export function wipeAll() {
  wipeMoney();
  wipeNotes();
  db.execSync('DELETE FROM entries; DELETE FROM people;');
}
