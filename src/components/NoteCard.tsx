import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useT } from '@/i18n/useT';
import { formatDate, formatTime, relativeDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { TAG_META, type Note } from '@/lib/noteTypes';
import { useNotes } from '@/store/useNotes';
import { radius, useTheme } from '@/theme';
import { PressableScale, T, type IconName } from './ui';

export function reminderLabel(ts: number, now = Date.now()) {
  const day = relativeDay(ts, now);
  return `${day === formatDate(ts) ? formatDate(ts) : day} · ${formatTime(ts)}`;
}

export function NoteCard({ note, compact }: { note: Note; compact?: boolean }) {
  const c = useTheme();
  const t = useT();
  const toggleItem = useNotes((s) => s.toggleItem);
  const toggleDone = useNotes((s) => s.toggleDone);
  const meta = TAG_META[note.tag];
  const items = note.items.filter((i) => i.text.trim());
  const doneCount = items.filter((i) => i.done).length;
  const [now] = useState(() => Date.now());
  const overdue = !!note.remindAt && !note.done && note.remindAt < now;
  const shown = compact ? items.slice(0, 3) : items.slice(0, 5);

  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/note', params: { id: note.id } })}
      style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: 14, borderWidth: c.dark ? 0.5 : 0, borderColor: c.border, opacity: note.done ? 0.6 : 1 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <PressableScale
          onPress={() => {
            haptic.light();
            toggleDone(note.id);
          }}
          hitSlop={10}
          style={{ marginEnd: 10, marginTop: 1 }}
        >
          <Ionicons name={note.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={note.done ? c.owed : meta.color} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T v="label" style={{ flex: 1, fontSize: 15.5, textDecorationLine: note.done ? 'line-through' : 'none' }} numberOfLines={1}>
              {note.title.trim() || note.body.trim().split('\n')[0] || items[0]?.text || t('notes.untitled')}
            </T>
            {note.pinned && <Ionicons name="pin" size={14} color={c.amber} style={{ marginStart: 6 }} />}
          </View>
          {!!note.body.trim() && !!note.title.trim() && (
            <T v="caption" muted numberOfLines={compact ? 1 : 2} style={{ marginTop: 2 }}>
              {note.body.trim()}
            </T>
          )}
          {shown.map((i) => (
            <PressableScale key={i.id} hapticOnPress={false} onPress={() => toggleItem(note.id, i.id)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
              <Ionicons name={i.done ? 'checkbox' : 'square-outline'} size={17} color={i.done ? c.owed : c.textFaint} />
              <T style={{ marginStart: 8, flex: 1, fontSize: 14, textDecorationLine: i.done ? 'line-through' : 'none', opacity: i.done ? 0.55 : 1 }} numberOfLines={1}>
                {i.text}
              </T>
            </PressableScale>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: meta.color + '1F' }}>
              <Ionicons name={meta.icon as IconName} size={12} color={meta.color} />
              <T v="caption" color={meta.color} style={{ marginStart: 4, fontWeight: '600' }}>
                {t(`notes.tag.${note.tag}`)}
              </T>
            </View>
            {items.length > 0 && (
              <T v="caption" faint>
                {doneCount}/{items.length}
              </T>
            )}
            {note.remindAt && !note.done && (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="alarm-outline" size={13} color={overdue ? c.owe : c.amber} />
                <T v="caption" color={overdue ? c.owe : c.amber} style={{ marginStart: 3, fontWeight: '600' }}>
                  {reminderLabel(note.remindAt, now)}
                </T>
              </View>
            )}
          </View>
        </View>
      </View>
    </PressableScale>
  );
}
