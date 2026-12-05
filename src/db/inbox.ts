import { db } from './database';

export interface InboxItem {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  at: number;
  read: boolean;
}

type Row = { id: string; title: string; body: string | null; url: string | null; at: number; read: number };

const KEEP = 100;

export const listInbox = (): InboxItem[] =>
  db.getAllSync<Row>('SELECT * FROM inbox ORDER BY at DESC LIMIT ?', KEEP).map((r) => ({ ...r, read: !!r.read }));

/** Adds a delivered notification; keeps the read flag if it is already there. */
export function addInbox(i: Omit<InboxItem, 'read'>, read = false) {
  db.runSync(
    'INSERT INTO inbox (id, title, body, url, at, read) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET read = MAX(read, excluded.read)',
    i.id,
    i.title,
    i.body,
    i.url,
    i.at,
    read ? 1 : 0,
  );
}

export const markRead = (id: string) => db.runSync('UPDATE inbox SET read = 1 WHERE id = ?', id);
export const markAllRead = () => db.runSync('UPDATE inbox SET read = 1 WHERE read = 0');
export const clearInbox = () => db.runSync('DELETE FROM inbox');
export const pruneInbox = () => db.runSync('DELETE FROM inbox WHERE id NOT IN (SELECT id FROM inbox ORDER BY at DESC LIMIT ?)', KEEP);
