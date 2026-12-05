import { Ionicons } from '@expo/vector-icons';
import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Card, IconButton, PressableScale, SectionHeader, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { formatDate, formatTime, relativeDay } from '@/lib/format';
import { Notifications } from '@/lib/notifications';
import { useInbox } from '@/store/useInbox';
import { useTheme } from '@/theme';

type Upcoming = { id: string; title: string; body: string | null; at: number; url: string | null };

const when = (ts: number) => `${relativeDay(ts) === formatDate(ts) ? formatDate(ts) : relativeDay(ts)} · ${formatTime(ts)}`;

/** Every notification the app sent, plus the ones scheduled next. */
export default function Inbox() {
  const c = useTheme();
  const t = useT();
  const items = useInbox((s) => s.items);
  const { sync, open, markAllRead, clear } = useInbox.getState();
  const [upcoming, setUpcoming] = useState<Upcoming[]>([]);
  // Snapshot which ones were unread when the screen opened, so the dots stay visible while reading.
  const [unreadIds] = useState(() => new Set(useInbox.getState().items.filter((i) => !i.read).map((i) => i.id)));

  useEffect(() => {
    sync().then(() => markAllRead());
    Notifications.getAllScheduledNotificationsAsync()
      .then((list) => {
        const next = list
          .map((r) => {
            const trig = r.trigger as { value?: number; date?: number | string } | null;
            const raw = trig?.value ?? trig?.date;
            const at = typeof raw === 'number' ? raw : raw ? new Date(raw).getTime() : NaN;
            const url = r.content.data?.url;
            return { id: r.identifier, title: r.content.title ?? '', body: r.content.body ?? null, at, url: typeof url === 'string' ? url : null };
          })
          .filter((x) => Number.isFinite(x.at) && x.at > Date.now())
          .sort((a, b) => a.at - b.at)
          .slice(0, 10);
        setUpcoming(next);
      })
      .catch(() => {});
  }, [sync, markAllRead]);

  const go = (id: string | null, url: string | null) => {
    if (id) open(id);
    if (url) router.push(url as Href);
  };

  const confirmClear = () =>
    Alert.alert(t('inbox.clearTitle'), t('inbox.clearBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('inbox.clear'), style: 'destructive', onPress: clear },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: t('inbox.title'),
          headerRight: () => (items.length ? <IconButton icon="trash-outline" size={19} label={t('inbox.clear')} onPress={confirmClear} /> : null),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
        {items.length === 0 ? (
          <Animated.View entering={FadeInDown.duration(300)} style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Ionicons name="notifications-off-outline" size={40} color={c.textFaint} />
            <T muted style={{ textAlign: 'center', marginTop: 10 }}>
              {t('inbox.empty')}
            </T>
          </Animated.View>
        ) : (
          <Card padded={false}>
            {items.map((i, idx) => {
              const fresh = unreadIds.has(i.id);
              return (
                <PressableScale
                  key={i.id}
                  onPress={() => go(i.id, i.url)}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', padding: 14, borderTopWidth: idx ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: fresh ? c.primary : 'transparent' }} />
                  <View style={{ flex: 1, marginStart: 10 }}>
                    <T v="label" style={{ fontWeight: fresh ? '800' : '600' }}>
                      {i.title}
                    </T>
                    {i.body ? (
                      <T v="caption" muted style={{ marginTop: 2 }}>
                        {i.body}
                      </T>
                    ) : null}
                    <T v="caption" faint style={{ marginTop: 4 }}>
                      {when(i.at)}
                    </T>
                  </View>
                  {i.url ? <Ionicons name="chevron-forward" size={16} color={c.textFaint} style={{ marginTop: 4 }} /> : null}
                </PressableScale>
              );
            })}
          </Card>
        )}

        {upcoming.length > 0 && (
          <>
            <SectionHeader title={t('inbox.upcoming')} />
            <Card padded={false}>
              {upcoming.map((u, idx) => (
                <PressableScale
                  key={u.id}
                  onPress={() => go(null, u.url)}
                  style={{ flexDirection: 'row', alignItems: 'flex-start', padding: 14, borderTopWidth: idx ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <Ionicons name="time-outline" size={18} color={c.textMuted} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, marginStart: 10 }}>
                    <T v="label">{u.title}</T>
                    <T v="caption" faint style={{ marginTop: 2 }}>
                      {when(u.at)}
                    </T>
                  </View>
                </PressableScale>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}
