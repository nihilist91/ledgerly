import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('ledger.db');

const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    avatar_uri TEXT,
    color TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY NOT NULL,
    person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('loan','payment','note')),
    direction TEXT CHECK (direction IN ('lent','borrowed')),
    amount INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    date INTEGER NOT NULL,
    due_date INTEGER,
    loan_id TEXT REFERENCES entries(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_entries_person ON entries(person_id);
  CREATE INDEX IF NOT EXISTS idx_entries_loan ON entries(loan_id);
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v2 — household money: souk trips, shopping list, expenses, bills, budgets, savings jars
  `
  CREATE TABLE IF NOT EXISTS trips (
    id TEXT PRIMARY KEY NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    cash_start INTEGER,
    cash_end INTEGER,
    note TEXT
  );
  CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    due_day INTEGER NOT NULL,
    category TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    category TEXT NOT NULL,
    date INTEGER NOT NULL,
    trip_id TEXT REFERENCES trips(id) ON DELETE CASCADE,
    bill_id TEXT REFERENCES bills(id) ON DELETE SET NULL,
    period TEXT,
    qty TEXT,
    note TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
  CREATE INDEX IF NOT EXISTS idx_expenses_trip ON expenses(trip_id);
  CREATE TABLE IF NOT EXISTS shopping_items (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    qty TEXT,
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    done_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS budgets (
    category TEXT PRIMARY KEY NOT NULL,
    amount INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS jars (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    target INTEGER NOT NULL,
    color TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS jar_moves (
    id TEXT PRIMARY KEY NOT NULL,
    jar_id TEXT NOT NULL REFERENCES jars(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,
    note TEXT,
    date INTEGER NOT NULL
  );
  `,
  // v3 — income, Dart (rotating savings circle), bills repeating every N months
  `
  ALTER TABLE bills ADD COLUMN every_months INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE bills ADD COLUMN anchor_month TEXT;
  ALTER TABLE expenses ADD COLUMN dart_id TEXT;
  CREATE TABLE IF NOT EXISTS incomes (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    every_months INTEGER NOT NULL DEFAULT 1,
    day INTEGER NOT NULL,
    anchor_month TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS income_receipts (
    id TEXT PRIMARY KEY NOT NULL,
    income_id TEXT NOT NULL REFERENCES incomes(id) ON DELETE CASCADE,
    period TEXT NOT NULL,
    amount INTEGER NOT NULL,
    date INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS darts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    contribution INTEGER NOT NULL,
    every_months INTEGER NOT NULL DEFAULT 1,
    members INTEGER NOT NULL,
    payout INTEGER NOT NULL,
    received INTEGER NOT NULL DEFAULT 0,
    payout_date INTEGER,
    first_due INTEGER NOT NULL,
    payments_at_setup INTEGER NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  `,
  // v4 — notes & to-dos
  `
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    tag TEXT NOT NULL DEFAULT 'personal',
    pinned INTEGER NOT NULL DEFAULT 0,
    items TEXT NOT NULL DEFAULT '[]',
    remind_at INTEGER,
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  `,
  // v5 — accounts (bank, cash…) with live balances
  `
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'bank',
    color TEXT NOT NULL,
    opening INTEGER NOT NULL DEFAULT 0,
    opening_date INTEGER NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS account_moves (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL DEFAULT 'transfer',
    from_id TEXT,
    to_id TEXT,
    amount INTEGER NOT NULL,
    note TEXT,
    date INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  ALTER TABLE expenses ADD COLUMN account_id TEXT;
  ALTER TABLE income_receipts ADD COLUMN account_id TEXT;
  ALTER TABLE jar_moves ADD COLUMN account_id TEXT;
  ALTER TABLE trips ADD COLUMN account_id TEXT;
  ALTER TABLE entries ADD COLUMN account_id TEXT;
  `,
  // v6 — in-app notification inbox
  `
  CREATE TABLE IF NOT EXISTS inbox (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    url TEXT,
    at INTEGER NOT NULL,
    read INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_inbox_at ON inbox(at);
  `,
  // v7 — regulars (football pitch, office breakfast pot…)
  `
  CREATE TABLE IF NOT EXISTS regulars (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'other',
    kind TEXT NOT NULL DEFAULT 'each',
    icon TEXT NOT NULL DEFAULT 'cash-outline',
    account_id TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  );
  ALTER TABLE expenses ADD COLUMN regular_id TEXT;
  CREATE INDEX IF NOT EXISTS idx_expenses_regular ON expenses(regular_id);
  `,
];

export function migrate() {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[version]);
    });
    version++;
    db.execSync(`PRAGMA user_version = ${version}`);
  }
}
