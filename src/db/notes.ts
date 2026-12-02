import type { Note, NoteTag } from '@/lib/noteTypes';
import { db } from './database';

type Row = Record<string, unknown>;

const toNote = (r: Row): Note => {
  let items: Note['items'] = [];
  try {
    items = JSON.parse(String(r.items ?? '[]'));
  } catch {
    items = [];
  }
  return {
    id: String(r.id),
    title: String(r.title ?? ''),
    body: String(r.body ?? ''),
    tag: (r.tag as NoteTag) ?? 'personal',
    pinned: !!r.pinned,
    items: Array.isArray(items) ? items : [],
    remindAt: r.remind_at === null || r.remind_at === undefined ? null : Number(r.remind_at),
    done: !!r.done,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
};

export const listNotes = (): Note[] => db.getAllSync<Row>('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC').map(toNote);

export function upsertNote(n: Note) {
  db.runSync(
    `INSERT INTO notes (id, title, body, tag, pinned, items, remind_at, done, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body, tag = excluded.tag, pinned = excluded.pinned, items = excluded.items, remind_at = excluded.remind_at, done = excluded.done, created_at = excluded.created_at, updated_at = excluded.updated_at`,
    n.id,
    n.title,
    n.body,
    n.tag,
    n.pinned ? 1 : 0,
    JSON.stringify(n.items ?? []),
    n.remindAt,
    n.done ? 1 : 0,
    n.createdAt,
    n.updatedAt,
  );
}

export const deleteNote = (id: string) => db.runSync('DELETE FROM notes WHERE id = ?', id);
export const wipeNotes = () => db.execSync('DELETE FROM notes;');
