import { File, Paths } from 'expo-file-system';
import * as repo from '@/db/repo';
import { t } from '@/i18n/core';
import { useLedger } from '@/store/useLedger';
import { DAY } from './ledger';

const clean = (s: string) => s.replace(/\s+/g, '');

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

/** Sends a full JSON backup as a document to the configured Telegram chat. */
export async function sendBackupToTelegram(token: string, chatId: string): Promise<{ ok: boolean; error?: string }> {
  const tk = clean(token);
  const chat = clean(chatId);
  if (!tk || !chat) return { ok: false, error: t('tgbackup.missing') };
  const data = repo.exportAll();
  const name = `ledgerly-backup-${stamp()}.json`;
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(JSON.stringify(data));
  const form = new FormData();
  form.append('chat_id', chat);
  form.append(
    'caption',
    `💾 Ledgerly backup · ${data.people.length} 👤 · ${data.entries.length} 🤝 · ${data.money?.expenses.length ?? 0} 🧾 · ${data.notes?.length ?? 0} 📝`,
  );
  // React Native's FormData accepts { uri, name, type } for files.
  form.append('document', { uri: file.uri, name, type: 'application/json' } as unknown as Blob);
  try {
    const res = await fetch(`https://api.telegram.org/bot${tk}/sendDocument`, { method: 'POST', body: form });
    const json = (await res.json()) as { ok: boolean; description?: string };
    return json.ok ? { ok: true } : { ok: false, error: json.description ?? `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    try {
      file.delete();
    } catch {
      /* already gone */
    }
  }
}

let running = false;

/** Called when the app opens / comes back: sends a backup if one is due. Silent on failure (tries again next time). */
export async function maybeAutoBackup() {
  const { settings, setSetting } = useLedger.getState();
  if (running || settings.backupEvery === 'off' || !settings.backupToken || !settings.backupChatId) return;
  const every = settings.backupEvery === 'daily' ? DAY : 7 * DAY;
  if (Date.now() - settings.lastBackupAt < every) return;
  running = true;
  try {
    const r = await sendBackupToTelegram(settings.backupToken, settings.backupChatId);
    if (r.ok) setSetting('lastBackupAt', Date.now());
  } finally {
    running = false;
  }
}
