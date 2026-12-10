import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRegularLine } from '@/components/RegularsSection';
import { AmountSheet } from '@/components/Sheets';
import { Button, Card, IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { budgetWarning } from '@/lib/budgetAlert';
import { formatDate, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { regularStats } from '@/lib/regulars';
import { CATEGORY_META } from '@/lib/walletTypes';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function RegularDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const regular = useMoney((s) => s.regulars.find((r) => r.id === id));
  const expenses = useMoney((s) => s.expenses);
  const accounts = useMoney((s) => s.accounts);
  const { payRegular, removeExpense } = useMoney.getState();
  const defaultAccount = useDefaultAccountId();
  const line = useRegularLine();
  const [now] = useState(() => Date.now());
  const [paying, setPaying] = useState(false);
  const stats = useMemo(() => (regular ? regularStats(regular, expenses, now) : null), [regular, expenses, now]);

  if (!regular || !stats) return null;
  const color = CATEGORY_META[regular.category].color;
  const isPot = regular.kind === 'pot';
  const accName = (aid: string | null | undefined) => accounts.find((a) => a.id === aid)?.name;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: regular.name,
          headerRight: () => <IconButton icon="create-outline" size={19} label={t('action.edit')} onPress={() => router.push({ pathname: '/regular-form', params: { id: regular.id } })} />,
        }}
      />
      <FlatList
        data={stats.payments}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 100 }}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown.duration(300)}>
            <Card style={{ borderRadius: radius.xl, padding: 20, backgroundColor: color + (c.dark ? '2A' : '16') }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name={regular.icon as IconName} size={18} color={color} />
                <T v="caption" muted style={{ marginStart: 6 }}>
                  {isPot ? t('regulars.kind.pot') : t('regulars.kind.each')} · {formatMoney(regular.amount, currency)}
                </T>
              </View>
              <T v="caption" muted style={{ marginTop: 10 }}>
                {t('regulars.thisMonth')}
              </T>
              <T v="display">{formatMoney(stats.monthTotal, currency)}</T>
              <T v="caption" muted style={{ marginTop: 2 }}>
                {line(stats)}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 12 }}>
                <T v="caption" style={{ fontWeight: '700' }}>
                  {t('regulars.allTime', { n: stats.count, amount: formatMoney(stats.total, currency) })}
                </T>
                {isPot && stats.perDay !== null && (
                  <T v="caption" style={{ fontWeight: '700' }}>
                    ≈ {t('regulars.perDay', { amount: formatMoney(stats.perDay, currency) })}
                  </T>
                )}
                {isPot && stats.nextAround !== null && (
                  <T v="caption" color={stats.nextAround <= now ? c.owe : c.textMuted} style={{ fontWeight: '700' }}>
                    {t('regulars.nextAround', { date: formatDate(stats.nextAround) })}
                  </T>
                )}
              </View>
            </Card>
            <T v="h2" style={{ marginTop: 22, marginBottom: 10 }}>
              {t('accounts.history')}
            </T>
          </Animated.View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 0.5, backgroundColor: c.border }} />}
        renderItem={({ item, index }) => {
          const prev = stats.payments[index + 1];
          const gap = isPot && prev ? Math.round((item.date - prev.date) / 86400000) : null;
          const acc = accName(item.accountId);
          return (
            <PressableScale
              onPress={() => router.push({ pathname: '/expense', params: { id: item.id } })}
              onLongPress={() =>
                Alert.alert(t('regulars.deletePayment'), `${formatDate(item.date)} · ${formatMoney(item.amount, currency)}`, [
                  { text: t('common.cancel'), style: 'cancel' },
                  { text: t('common.delete'), style: 'destructive', onPress: () => removeExpense(item.id) },
                ])
              }
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}
            >
              <View style={{ flex: 1 }}>
                <T v="label">
                  {formatDate(item.date)} · {formatTime(item.date)}
                </T>
                <T v="caption" faint>
                  {[acc, item.note, gap !== null ? t('regulars.lasted', { n: gap }) : null].filter(Boolean).join(' · ') || ' '}
                </T>
              </View>
              <T v="money" style={{ fontSize: 15 }}>
                {formatMoney(item.amount, currency)}
              </T>
            </PressableScale>
          );
        }}
        ListEmptyComponent={
          <T muted style={{ textAlign: 'center', paddingVertical: 20 }}>
            {t('regulars.noPayments')}
          </T>
        }
      />
      <View style={{ position: 'absolute', left: 18, right: 18, bottom: insets.bottom + 14 }}>
        <Button title={isPot ? t('regulars.topUp') : t('regulars.pay')} icon="add" onPress={() => setPaying(true)} />
      </View>
      {paying && (
        <AmountSheet
          visible
          title={regular.name}
          subtitle={isPot ? t('regulars.topUpSub') : t('regulars.paySub')}
          initial={regular.amount}
          confirmLabel={isPot ? t('regulars.topUp') : t('regulars.pay')}
          account={{ initial: regular.accountId ?? defaultAccount, label: t('accounts.paidFrom') }}
          onConfirm={(amt, acc) => {
            const crossed = payRegular(regular, amt, acc);
            setPaying(false);
            haptic.success();
            budgetWarning(crossed, t, currency);
          }}
          onClose={() => setPaying(false)}
        />
      )}
    </View>
  );
}
