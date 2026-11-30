export const NOTE_TAGS = ['personal', 'work', 'study', 'money'] as const;
export type NoteTag = (typeof NOTE_TAGS)[number];

export const TAG_META: Record<NoteTag, { icon: string; color: string }> = {
  personal: { icon: 'person-outline', color: '#5B6CF0' },
  work: { icon: 'briefcase-outline', color: '#2D9CDB' },
  study: { icon: 'school-outline', color: '#9B5DE5' },
  money: { icon: 'cash-outline', color: '#12A27A' },
};

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  tag: NoteTag;
  pinned: boolean;
  items: ChecklistItem[];
  remindAt: number | null;
  /** A to-do is "done" when ticked off as a whole. */
  done: boolean;
  createdAt: number;
  updatedAt: number;
}

export const noteIsEmpty = (n: Pick<Note, 'title' | 'body' | 'items'>) => !n.title.trim() && !n.body.trim() && n.items.every((i) => !i.text.trim());
