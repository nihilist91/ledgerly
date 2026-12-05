import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { Fab } from '@/components/Fab';
import { NetBalanceCard, TotalCard } from '@/components/Summary';
import { Card, EmptyState, PressableScale, SectionHeader, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { HomeNotes } from '@/components/HomeNotes';
import { isRTL } from '@/i18n/core';
import { dueLabel, firstName, formatMonth, relativeDay } from '@/lib/format';
import { monthKey, shiftMonth } from '@/lib/wallet';
import { DAY } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { useInbox } from '@/store/useInbox';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';


export default function Dashboard() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const userName = useLedger((s) => s.settings.userName);
  const unread = useInbox((s) => s.unread);
  const entries = useLedger((s) => s.entries);
  const people = useLedger((s) => s.people);
  const { summaries, totals, loans } = useSnapshot();

  const [now] = useState(() => Date.now());
  const hour = new Date(now).getHours();
  const greeting = hour < 5 ? t('home.upLate') : hour < 12 ? t('home.morning') : hour < 18 ? t('home.afternoon') : t('home.evening');
  const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const owedPeople = summaries.filter((s) => s.owedToMe > 0).length;
  const owePeople = summaries.filter((s) => s.iOwe > 0).length;

  const dueSoon = useMemo(() => {
    const horizon = now + 7 * DAY;
    return [...loans.values()]
      .filter((l) => l.status !== 'settled' && l.dueDate !== null && l.dueDate <= horizon)
      .sort((a, b) => a.dueDate! - b.dueDate!)
      .slice(0, 5);
  }, [loans, now]);

  const top = summaries.filter((s) => s.net !== 0).sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 8);
  const recent = useMemo(() => [...entries].filter((e) => e.kind !== 'note').sort((a, b) => b.createdAt - a.createdAt).slice(0, 6), [entries]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <View>
            <T muted v="label">
              {greeting}
              {userName ? `, ${firstName(userName)}` : ''}
            </T>
            <T v="title">{t('home.title')}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <PressableScale
              accessibilityLabel={t('split.title')}
              onPress={() => router.push('/split')}
              style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
            >
              <Ionicons name="receipt-outline" size={18} color={c.primary} />
              <T v="label" color={c.primary} style={{ marginLeft: 6 }}>
                {t('split.short')}
              </T>
            </PressableScale>
            <PressableScale accessibilityLabel={t('inbox.title')} onPress={() => router.push('/inbox')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={unread ? 'notifications' : 'notifications-outline'} size={20} color={c.text} />
              {unread > 0 && (
                <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: c.owe, alignItems: 'center', justifyContent: 'center' }}>
                  <T style={{ color: '#fff', fontSize: 10, fontWeight: '800', lineHeight: 12 }}>{unread > 9 ? '9+' : unread}</T>
                </View>
              )}
            </PressableScale>
            <PressableScale accessibilityLabel={t('tabs.settings')} onPress={() => router.push('/settings')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="settings-outline" size={20} color={c.text} />
            </PressableScale>
          </View>
        </View>

        <NetBalanceCard owedToMe={totals.owedToMe} iOwe={totals.iOwe} currency={currency} activeCount={totals.activeCount} overdueCount={totals.overdueCount} />

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <TotalCard kind="owed" amount={totals.owedToMe} currency={currency} people={owedPeople} delay={80} />
          <TotalCard kind="owe" amount={totals.iOwe} currency={currency} people={owePeople} delay={140} />
        </View>

        {new Date(now).getDate() <= 7 && (
          <PressableScale
            onPress={() => router.push({ pathname: '/recap', params: { month: shiftMonth(monthKey(now), -1) } })}
            style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.lg, backgroundColor: c.primarySoft }}
          >
            <Ionicons name="stats-chart" size={20} color={c.primary} />
            <T v="label" color={c.primary} style={{ flex: 1, marginStart: 10 }}>
              {t('recap.ready', { month: formatMonth(shiftMonth(monthKey(now), -1)) })}
            </T>
            <Ionicons name={isRTL() ? 'chevron-back' : 'chevron-forward'} size={18} color={c.primary} />
          </PressableScale>
        )}

        <HomeNotes />

        {people.length === 0 && (
          <EmptyState
            icon="wallet-outline"
            title={t('home.emptyTitle')}
            body={t('home.emptyBody')}
            action={t('home.emptyAction')}
            onAction={() => router.push('/add')}
          />
        )}

        {dueSoon.length > 0 && (
          <>
            <SectionHeader title={t('home.dueSoon')} />
            <Card padded={false}>
              {dueSoon.map((l, i) => {
                const p = peopleById.get(l.personId);
                if (!p) return null;
                const mine = l.direction === 'lent';
                return (
                  <PressableScale
                    key={l.id}
                    onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })}
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
                  >
                    <Avatar person={p} size={36} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <T v="label">{p.name}</T>
                      <T v="caption" color={l.overdue ? c.owe : c.amber} style={{ fontWeight: '600' }}>
                        {dueLabel(l.dueDate!)} · {mine ? t('people.owesYou') : t('people.youOwe')}
                      </T>
                    </View>
                    <T v="money" color={mine ? c.owed : c.owe}>
                      {formatMoney(l.remaining, currency)}
                    </T>
                  </PressableScale>
                );
              })}
            </Card>
          </>
        )}

        {top.length > 0 && (
          <>
            <SectionHeader title={t('home.balances')} action={t('common.seeAll')} onAction={() => router.push('/people')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
              {top.map((s, i) => (
                <Animated.View key={s.person.id} entering={FadeInDown.delay(i * 40)}>
                  <PressableScale
                    onPress={() => router.push({ pathname: '/person/[id]', params: { id: s.person.id } })}
                    style={{ width: 104, padding: 12, borderRadius: radius.lg, backgroundColor: c.surface, alignItems: 'center', borderWidth: c.dark ? 0.5 : 0, borderColor: c.border }}
                  >
                    <Avatar person={s.person} size={48} />
                    <T v="caption" style={{ marginTop: 8, fontWeight: '600' }} numberOfLines={1}>
                      {firstName(s.person.name)}
                    </T>
                    <T v="label" color={s.net > 0 ? c.owed : c.owe} style={{ marginTop: 2, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                      {formatMoney(s.net, currency, { sign: true, compact: true })}
                    </T>
                  </PressableScale>
                </Animated.View>
              ))}
            </ScrollView>
          </>
        )}

        {recent.length > 0 && (
          <>
            <SectionHeader title={t('home.recent')} action={t('insights.title')} onAction={() => router.push('/insights')} />
            <Card padded={false}>
              {recent.map((e, i) => {
                const p = peopleById.get(e.personId);
                if (!p) return null;
                const isPayment = e.kind === 'payment';
                const inflow = isPayment ? e.direction === 'lent' : e.direction === 'borrowed';
                const fn = firstName(p.name);
                const label = isPayment
                  ? e.direction === 'lent'
                    ? t('recent.theyPaid', { name: fn })
                    : t('recent.youPaid', { name: fn })
                  : e.direction === 'lent'
                    ? t('recent.lentTo', { name: fn })
                    : t('recent.borrowedFrom', { name: fn });
                return (
                  <PressableScale
                    key={e.id}
                    onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })}
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isPayment ? c.surfaceAlt : e.direction === 'lent' ? c.owedSoft : c.oweSoft,
                      }}
                    >
                      <Ionicons
                        name={isPayment ? 'checkmark' : e.direction === 'lent' ? 'arrow-up' : 'arrow-down'}
                        size={18}
                        color={isPayment ? c.textMuted : e.direction === 'lent' ? c.owed : c.owe}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <T v="label" numberOfLines={1}>
                        {label}
                      </T>
                      <T v="caption" muted numberOfLines={1}>
                        {e.note ? `${e.note} · ` : ''}
                        {relativeDay(e.date)}
                      </T>
                    </View>
                    <T v="money" color={inflow ? c.owed : c.text} style={{ fontSize: 15 }}>
                      {inflow ? '+' : '−'}
                      {formatMoney(e.amount, currency)}
                    </T>
                  </PressableScale>
                );
              })}
            </Card>
          </>
        )}
      </ScrollView>
      <Fab />
    </View>
  );
}
