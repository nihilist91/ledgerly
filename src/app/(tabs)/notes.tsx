import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NoteCard } from '@/components/NoteCard';
import { Chip, EmptyState, PressableScale, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { haptic } from '@/lib/haptics';
import { NOTE_TAGS, type NoteTag } from '@/lib/noteTypes';
import { useNotes } from '@/store/useNotes';
import { radius, useTheme } from '@/theme';

type Filter = 'all' | NoteTag | 'reminders' | 'done';

export default function Notes() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const notes = useNotes((s) => s.notes);
  const save = useNotes((s) => s.save);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [quick, setQuick] = useState('');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filter === 'done') return n.done;
        if (n.done && filter !== 'all') return false;
        if (filter === 'reminders') return n.remindAt !== null;
        if (filter !== 'all') return n.tag === filter;
        return true;
      })
      .filter((n) => !needle || [n.title, n.body, ...n.items.map((i) => i.text)].some((s) => s.toLowerCase().includes(needle)))
      .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, q, filter]);

  // Quick capture: type a to-do and hit enter — saved without opening the editor.
  const addQuick = () => {
    const text = quick.trim();
    if (!text) return;
    save({ title: text, tag: filter !== 'all' && filter !== 'reminders' && filter !== 'done' ? filter : 'personal' });
    setQuick('');
    haptic.light();
  };

  const filters: { v: Filter; label: string }[] = [
    { v: 'all', label: t('filter.all') },
    ...NOTE_TAGS.map((tag) => ({ v: tag as Filter, label: t(`notes.tag.${tag}`) })),
    { v: 'reminders', label: t('notes.reminders') },
    { v: 'done', label: t('notes.done') },
  ];
  const align = isRTL() ? 'right' : 'left';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 18 }}>
        <T v="title">{t('tabs.notes')}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 44, marginTop: 12 }}>
          <Ionicons name="search" size={17} color={c.textFaint} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('notes.search')} placeholderTextColor={c.textFaint} style={{ flex: 1, marginStart: 8, color: c.text, fontSize: 15, textAlign: align }} />
        </View>
        <FlatList
          horizontal
          data={filters}
          keyExtractor={(f) => f.v}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 12 }}
          renderItem={({ item }) => <Chip label={item.label} active={filter === item.v} onPress={() => setFilter(item.v)} />}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <TextInput
            value={quick}
            onChangeText={setQuick}
            onSubmitEditing={addQuick}
            blurOnSubmit={false}
            returnKeyType="done"
            placeholder={t('notes.quick')}
            placeholderTextColor={c.textFaint}
            style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 15, textAlign: align }}
          />
          <PressableScale onPress={addQuick} style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={24} color={c.onPrimary} />
          </PressableScale>
        </View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 30)} layout={LinearTransition}>
            <NoteCard note={item} />
          </Animated.View>
        )}
        ListEmptyComponent={
          notes.length === 0 ? (
            <EmptyState icon="document-text-outline" title={t('notes.emptyTitle')} body={t('notes.emptyBody')} action={t('notes.new')} onAction={() => router.push('/note')} />
          ) : (
            <EmptyState icon="search-outline" title={t('common.noMatch')} body={t('common.noMatchBody')} />
          )
        }
      />
      <PressableScale
        accessibilityLabel={t('notes.new')}
        onPress={() => {
          haptic.medium();
          router.push('/note');
        }}
        style={{ position: 'absolute', end: 20, bottom: 24, width: 62, height: 62, borderRadius: radius.xl, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', elevation: 8 }}
      >
        <Ionicons name="create-outline" size={27} color={c.onPrimary} />
      </PressableScale>
    </View>
  );
}
