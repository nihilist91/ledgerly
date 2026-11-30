import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useT } from '@/i18n/useT';
import { DAY } from '@/lib/ledger';
import { useNotes } from '@/store/useNotes';
import { NoteCard } from './NoteCard';
import { SectionHeader } from './ui';

/** Pinned notes + to-dos with a reminder in the next 3 days (or overdue), shown on Home. */
export function HomeNotes() {
  const t = useT();
  const notes = useNotes((s) => s.notes);
  const [now] = useState(() => Date.now());
  const list = notes
    .filter((n) => !n.done && (n.pinned || (n.remindAt !== null && n.remindAt < now + 3 * DAY)))
    .sort((a, b) => (a.remindAt ?? Infinity) - (b.remindAt ?? Infinity))
    .slice(0, 4);
  if (!list.length) return null;
  return (
    <>
      <SectionHeader title={t('notes.home')} action={t('common.seeAll')} onAction={() => router.push('/notes')} />
      <View style={{ gap: 10 }}>
        {list.map((n) => (
          <NoteCard key={n.id} note={n} compact />
        ))}
      </View>
    </>
  );
}
