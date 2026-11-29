import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fab } from '@/components/Fab';
import { PersonRow } from '@/components/PersonRow';
import { Chip, EmptyState, IconButton, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { useCurrency, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

type Filter = 'all' | 'owed' | 'owe' | 'overdue' | 'settled';

export default function People() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { summaries } = useSnapshot();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return summaries
      .filter((s) => !needle || s.person.name.toLowerCase().includes(needle) || (s.person.phone ?? '').includes(needle))
      .filter((s) => {
        switch (filter) {
          case 'owed':
            return s.owedToMe > 0;
          case 'owe':
            return s.iOwe > 0;
          case 'overdue':
            return s.activeLoans.some((l) => l.overdue);
          case 'settled':
            return s.activeLoans.length === 0;
          default:
            return true;
        }
      })
      .sort((a, b) => {
        const ao = a.activeLoans.length ? 0 : 1;
        const bo = b.activeLoans.length ? 0 : 1;
        return ao - bo || Math.abs(b.net) - Math.abs(a.net) || b.lastActivity - a.lastActivity;
      });
  }, [summaries, q, filter]);

  const filters: { v: Filter; label: string }[] = [
    { v: 'all', label: t('filter.all') },
    { v: 'owed', label: t('filter.oweMe') },
    { v: 'owe', label: t('filter.iOwe') },
    { v: 'overdue', label: t('status.overdue') },
    { v: 'settled', label: t('status.settled') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="title">{t('tabs.people')}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton icon="sparkles-outline" label={t('insights.title')} onPress={() => router.push('/insights')} />
            <IconButton icon="download-outline" label={t('import.title')} onPress={() => router.push('/import-contacts')} />
            <IconButton icon="person-add-outline" label={t('people.add')} onPress={() => router.push('/contact-form')} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 46, marginTop: 14 }}>
          <Ionicons name="search" size={18} color={c.textFaint} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('people.search')}
            placeholderTextColor={c.textFaint}
            style={{ flex: 1, marginLeft: 8, color: c.text, fontSize: 15 }}
          />
          {!!q && <Ionicons name="close-circle" size={18} color={c.textFaint} onPress={() => setQ('')} />}
        </View>
        <FlatList
          horizontal
          data={filters}
          keyExtractor={(f) => f.v}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 12 }}
          renderItem={({ item }) => <Chip label={item.label} active={filter === item.v} onPress={() => setFilter(item.v)} />}
        />
      </View>
      <FlatList
        data={list}
        keyExtractor={(s) => s.person.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120, gap: 10 }}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 10) * 35)} layout={LinearTransition}>
            <PersonRow s={item} currency={currency} />
          </Animated.View>
        )}
        ListHeaderComponent={
          list.length > 0 ? (
            <T v="caption" faint style={{ marginBottom: 2 }}>
              {t('people.swipeHint')}
            </T>
          ) : undefined
        }
        ListEmptyComponent={
          summaries.length === 0 ? (
            <EmptyState icon="people-outline" title={t('people.emptyTitle')} body={t('people.emptyBody')} action={t('import.title')} onAction={() => router.push('/import-contacts')} />
          ) : (
            <EmptyState icon="search-outline" title={t('common.noMatch')} body={t('common.noMatchBody')} />
          )
        }
      />
      <Fab />
    </View>
  );
}
