import { create } from 'zustand';
import * as n from '@/db/notes';
import { newId } from '@/db/repo';
import type { Note } from '@/lib/noteTypes';

interface NotesState {
  notes: Note[];
  ready: boolean;
  init: () => void;
  refresh: () => void;
  /** Creates or updates; returns the saved note. */
  save: (note: Partial<Note> & { id?: string }) => Note;
  remove: (id: string) => void;
  toggleDone: (id: string) => void;
  toggleItem: (noteId: string, itemId: string) => void;
  togglePin: (id: string) => void;
}

export const useNotes = create<NotesState>((set, get) => ({
  notes: [],
  ready: false,
  init: () => {
    if (get().ready) return;
    set({ notes: n.listNotes(), ready: true });
  },
  refresh: () => set({ notes: n.listNotes() }),
  save: (input) => {
    const now = Date.now();
    const prev = input.id ? get().notes.find((x) => x.id === input.id) : undefined;
    const note: Note = {
      id: prev?.id ?? input.id ?? newId(),
      title: input.title ?? prev?.title ?? '',
      body: input.body ?? prev?.body ?? '',
      tag: input.tag ?? prev?.tag ?? 'personal',
      pinned: input.pinned ?? prev?.pinned ?? false,
      items: input.items ?? prev?.items ?? [],
      remindAt: input.remindAt !== undefined ? input.remindAt : (prev?.remindAt ?? null),
      done: input.done ?? prev?.done ?? false,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };
    n.upsertNote(note);
    set({ notes: n.listNotes() });
    return note;
  },
  remove: (id) => {
    n.deleteNote(id);
    set({ notes: n.listNotes() });
  },
  toggleDone: (id) => {
    const x = get().notes.find((k) => k.id === id);
    if (x) get().save({ id, done: !x.done });
  },
  toggleItem: (noteId, itemId) => {
    const x = get().notes.find((k) => k.id === noteId);
    if (!x) return;
    get().save({ id: noteId, items: x.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) });
  },
  togglePin: (id) => {
    const x = get().notes.find((k) => k.id === id);
    if (x) get().save({ id, pinned: !x.pinned });
  },
}));
