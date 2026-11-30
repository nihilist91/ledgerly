import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reminderLabel } from '@/components/NoteCard';
import { Chip, IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { newId } from '@/db/repo';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { pickDate, pickTime } from '@/lib/datePicker';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { requestNotificationPermission } from '@/lib/notifications';
import { NOTE_TAGS, noteIsEmpty, TAG_META, type ChecklistItem, type NoteTag } from '@/lib/noteTypes';
import { useLedger } from '@/store/useLedger';
import { useNotes } from '@/store/useNotes';
import { radius, useTheme } from '@/theme';

const at = (base: number, h: number, m = 0) => {
  const d = new Date(base);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

export default function NoteEditor() {
  const params = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useNotes((s) => s.notes.find((n) => n.id === params.id));
  const { save, remove } = useNotes.getState();

  const [noteId, setNoteId] = useState<string | undefined>(existing?.id);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [items, setItems] = useState<ChecklistItem[]>(existing?.items ?? []);
  const [tag, setTag] = useState<NoteTag>(existing?.tag ?? 'personal');
  const [pinned, setPinned] = useState(existing?.pinned ?? false);
  const [remindAt, setRemindAt] = useState<number | null>(existing?.remindAt ?? null);
  const [now] = useState(() => Date.now());
  const first = useRef(true);
  const deleted = useRef(false);
  const latest = useRef({ noteId, title, body, items, tag, pinned, remindAt });
  useEffect(() => {
    latest.current = { noteId, title, body, items, tag, pinned, remindAt };
  });

  // Flush on leave (Android back button / swipe), so the last keystrokes are never lost.
  useEffect(
    () => () => {
      if (deleted.current) return;
      const l = latest.current;
      if (noteIsEmpty(l)) {
        if (l.noteId) useNotes.getState().remove(l.noteId);
      } else {
        useNotes.getState().save({ id: l.noteId, title: l.title, body: l.body, items: l.items, tag: l.tag, pinned: l.pinned, remindAt: l.remindAt });
      }
    },
    [],
  );

  // Autosave (debounced): nothing to tap, nothing to lose.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if (noteIsEmpty({ title, body, items }) && !noteId) return;
      const saved = save({ id: noteId, title, body, items, tag, pinned, remindAt });
      if (!noteId) setNoteId(saved.id);
    }, 350);
    return () => clearTimeout(timer);
  }, [title, body, items, tag, pinned, remindAt, noteId, save]);

  // Saving happens on unmount (see above) — closing is just navigating back.
  const close = () => router.back();

  const del = () =>
    Alert.alert(t('notes.deleteTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleted.current = true;
          if (noteId) remove(noteId);
          router.back();
        },
      },
    ]);

  const setReminder = async (ts: number | null) => {
    setRemindAt(ts);
    if (ts && useLedger.getState().settings.notifications) await requestNotificationPermission().catch(() => false);
    haptic.light();
  };

  const pickCustom = async () => {
    const d = await pickDate(remindAt ?? now + DAY, { minimumDate: new Date(now) });
    if (!d) return;
    const withTime = await pickTime(remindAt ? at(d, new Date(remindAt).getHours(), new Date(remindAt).getMinutes()) : at(d, 9));
    setReminder(withTime ?? at(d, 9));
  };

  const align = isRTL() ? 'right' : 'left';
  const todayEvening = at(now, 18);
  const presets: { label: string; ts: number }[] = [
    ...(todayEvening > now + 10 * 60_000 ? [{ label: t('notes.remindTonight'), ts: todayEvening }] : []),
    { label: t('notes.remindTomorrow'), ts: at(now + DAY, 9) },
    { label: t('notes.remindWeek'), ts: at(now + 7 * DAY, 9) },
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="arrow-back" label={t('common.back')} onPress={close} />
        <View style={{ flex: 1 }} />
        <IconButton icon={pinned ? 'pin' : 'pin-outline'} label={t('notes.pin')} color={pinned ? c.amber : c.text} onPress={() => setPinned((p) => !p)} />
        {noteId && <IconButton icon="trash-outline" label={t('common.delete')} color={c.danger} onPress={del} />}
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t('notes.titlePlaceholder')}
          placeholderTextColor={c.textFaint}
          style={{ color: c.text, fontSize: 24, fontWeight: '700', textAlign: align, paddingVertical: 6 }}
          autoFocus={!existing}
        />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={t('notes.bodyPlaceholder')}
          placeholderTextColor={c.textFaint}
          multiline
          style={{ color: c.text, fontSize: 16, lineHeight: 23, minHeight: 90, textAlign: align, textAlignVertical: 'top' }}
        />

        {/* Checklist */}
        <View style={{ marginTop: 8 }}>
          {items.map((i, idx) => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <PressableScale hapticOnPress onPress={() => setItems((list) => list.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))} hitSlop={8}>
                <Ionicons name={i.done ? 'checkbox' : 'square-outline'} size={22} color={i.done ? c.owed : c.textMuted} />
              </PressableScale>
              <TextInput
                value={i.text}
                onChangeText={(v) => setItems((list) => list.map((x) => (x.id === i.id ? { ...x, text: v } : x)))}
                placeholder={t('notes.itemPlaceholder')}
                placeholderTextColor={c.textFaint}
                autoFocus={idx === items.length - 1 && !i.text}
                onSubmitEditing={() => setItems((list) => [...list, { id: newId(), text: '', done: false }])}
                blurOnSubmit={false}
                style={{ flex: 1, marginStart: 10, color: c.text, fontSize: 16, paddingVertical: 6, textDecorationLine: i.done ? 'line-through' : 'none', textAlign: align }}
              />
              <PressableScale onPress={() => setItems((list) => list.filter((x) => x.id !== i.id))} hitSlop={8}>
                <Ionicons name="close" size={18} color={c.textFaint} />
              </PressableScale>
            </View>
          ))}
          <PressableScale onPress={() => setItems((list) => [...list, { id: newId(), text: '', done: false }])} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
            <Ionicons name="add-circle-outline" size={22} color={c.primary} />
            <T v="label" color={c.primary} style={{ marginStart: 8 }}>
              {t('notes.addItem')}
            </T>
          </PressableScale>
        </View>

        {/* Tag */}
        <T v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
          {t('notes.tag')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {NOTE_TAGS.map((k) => (
            <Chip key={k} label={t(`notes.tag.${k}`)} icon={TAG_META[k].icon as IconName} active={tag === k} color={TAG_META[k].color} onPress={() => setTag(k)} />
          ))}
        </View>

        {/* Reminder */}
        <T v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
          {t('notes.reminder')}
        </T>
        {remindAt && (
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: radius.md, backgroundColor: c.amberSoft, marginBottom: 10 }}>
            <Ionicons name="alarm" size={18} color={c.amber} />
            <T v="label" color={c.amber} style={{ flex: 1, marginStart: 8 }}>
              {reminderLabel(remindAt)}
            </T>
            <PressableScale onPress={() => setReminder(null)} hitSlop={8}>
              <Ionicons name="close-circle" size={20} color={c.amber} />
            </PressableScale>
          </View>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {presets.map((p) => (
            <Chip key={p.label} label={p.label} active={remindAt === p.ts} color={c.amber} onPress={() => setReminder(p.ts)} />
          ))}
          <Chip label={t('notes.remindPick')} icon="calendar-outline" onPress={pickCustom} />
        </View>
        <T v="caption" faint style={{ marginTop: 14 }}>
          {t('notes.autosave')}
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
