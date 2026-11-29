import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as repo from '@/db/repo';
import { t } from '@/i18n/core';
import { UNLOGGED } from './walletTypes';
import { buildLoans } from './ledger';
import { plainAmount } from './money';

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

async function writeAndShare(name: string, content: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: t('backup.dialog') });
  }
  return file.uri;
}

export async function exportJson() {
  const data = repo.exportAll();
  return writeAndShare(`ledgerly-backup-${stamp()}.json`, JSON.stringify(data, null, 2), 'application/json');
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCsv() {
  const { people, entries, settings } = repo.exportAll();
  const names = new Map(people.map((p) => [p.id, p.name]));
  const loans = buildLoans(entries);
  const iso = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : '');
  const header = ['date', 'person', 'type', 'direction', 'amount', 'currency', 'remaining', 'status', 'due_date', 'note', 'id', 'loan_id'];
  const rows = entries.map((e) => {
    const loan = e.kind === 'loan' ? loans.get(e.id) : undefined;
    return [
      iso(e.date),
      names.get(e.personId) ?? '',
      e.kind,
      e.direction ?? '',
      e.kind === 'note' ? '' : plainAmount(e.amount),
      settings.currency,
      loan ? plainAmount(loan.remaining) : '',
      loan?.status ?? '',
      iso(e.dueDate),
      e.note ?? '',
      e.id,
      e.loanId ?? '',
    ];
  });
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  return writeAndShare(`ledgerly-transactions-${stamp()}.csv`, '﻿' + csv, 'text/csv');
}

export async function exportExpensesCsv() {
  const { money, settings } = repo.exportAll();
  const iso = (ts: number) => new Date(ts).toISOString().slice(0, 10);
  const header = ['date', 'name', 'category', 'amount', 'currency', 'qty', 'souk_trip', 'bill_period', 'note', 'id'];
  const rows = (money?.expenses ?? []).map((e) => [
    iso(e.date),
    e.name === UNLOGGED ? t('trip.unlogged') : e.name,
    e.category,
    plainAmount(e.amount),
    settings.currency,
    e.qty ?? '',
    e.tripId ?? '',
    e.period ?? '',
    e.note ?? '',
    e.id,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  return writeAndShare(`ledgerly-expenses-${stamp()}.csv`, '\uFEFF' + csv, 'text/csv');
}

/** Returns the parsed backup, or null if the user cancelled. Throws on an invalid file. */
export async function pickBackup(): Promise<repo.BackupFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const text = await new File(res.assets[0].uri).text();
  let parsed: repo.BackupFile;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(t('backup.invalidJson'));
  }
  if (parsed?.app !== 'ledgerly') throw new Error(t('backup.notLedgerly'));
  return parsed;
}
