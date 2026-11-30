import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountSheet } from '@/components/Sheets';
import { Button, Card, IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { formatDate, formatTime, relativeDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { ACCOUNT_ICON } from '@/lib/walletTypes';
import type { TxnKind } from '@/lib/accounts';
import { useAccountTxns, useBalances } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

const KIND_ICON: Record<TxnKind, IconName> = {
  expense: 'remove-circle-outline',
  income: 'add-circle-outline',
  transfer: 'swap-horizontal-outline',
  adjust: 'construct-outline',
  loan: 'people-outline',
  repay: 'people-outline',
  jar: 'trophy-outline',
};

export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const account = useMoney((s) => s.accounts.find((a) => a.id === id));
  const { setRealBalance, removeAccountMove } = useMoney.getState();
  const { map } = useBalances();
  const txns = useAccountTxns(account);
  const [fixing, setFixing] = useState(false);

  if (!account) return null;
  const bal = map.get(account.id) ?? 0;
  const monthIn = txns.filter((x) => x.amount > 0 && new Date(x.date).getMonth() === new Date().getMonth()).reduce((s, x) => s + x.amount, 0);
  const monthOut = txns.filter((x) => x.amount < 0 && new Date(x.date).getMonth() === new Date().getMonth()).reduce((s, x) => s - x.amount, 0);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: account.name,
          headerRight: () => <IconButton icon="create-outline" size={19} label={t('action.edit')} onPress={() => router.push({ pathname: '/account-form', params: { id: account.id } })} />,
        }}
      />
      <FlatList
        data={txns}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 18, paddingBottom: 30 }}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown.duration(300)}>
            <Card style={{ borderRadius: radius.xl, padding: 20, backgroundColor: account.color + (c.dark ? '2A' : '16') }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name={ACCOUNT_ICON[account.kind] as IconName} size={18} color={account.color} />
                <T v="caption" muted style={{ marginStart: 6 }}>
                  {t('accounts.balanceInApp')}
                </T>
              </View>
              <T v="display" color={bal < 0 ? c.owe : c.text} style={{ marginTop: 4 }}>
                {formatMoney(bal, currency)}
              </T>
              <T v="caption" muted style={{ marginTop: 2 }}>
                {t('accounts.since', { amount: formatMoney(account.opening, currency), date: formatDate(account.openingDate, true) })}
              </T>
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
                <T v="caption" color={c.owed} style={{ fontWeight: '700' }}>
                  ↓ {formatMoney(monthIn, currency)}
                </T>
                <T v="caption" color={c.owe} style={{ fontWeight: '700' }}>
                  ↑ {formatMoney(monthOut, currency)}
                </T>
                <T v="caption" faint>
                  {t('accounts.thisMonth')}
                </T>
              </View>
            </Card>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button title={t('accounts.transfer')} icon="swap-horizontal" kind="soft" onPress={() => router.push({ pathname: '/transfer', params: { from: account.id } })} style={{ flex: 1 }} />
              <Button title={t('accounts.fix')} icon="construct-outline" kind="soft" onPress={() => setFixing(true)} style={{ flex: 1 }} />
            </View>
            <T v="h2" style={{ marginTop: 22, marginBottom: 10 }}>
              {t('accounts.history')}
            </T>
          </Animated.View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 0.5, backgroundColor: c.border }} />}
        renderItem={({ item }) => (
          <PressableScale
            onLongPress={
              item.kind === 'transfer' || item.kind === 'adjust'
                ? () =>
                    Alert.alert(t('accounts.undoMove'), `${item.label} · ${formatMoney(item.amount, currency)}`, [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.delete'), style: 'destructive', onPress: () => removeAccountMove(item.refId) },
                    ])
                : undefined
            }
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}
          >
            <Ionicons name={KIND_ICON[item.kind]} size={20} color={item.amount >= 0 ? c.owed : c.textMuted} />
            <View style={{ flex: 1, marginStart: 10 }}>
              <T v="label" numberOfLines={1}>
                {item.label}
              </T>
              <T v="caption" faint>
                {relativeDay(item.date) === formatDate(item.date) ? formatDate(item.date) : relativeDay(item.date)} · {formatTime(item.date)}
              </T>
            </View>
            <T v="money" style={{ fontSize: 15 }} color={item.amount >= 0 ? c.owed : c.text}>
              {formatMoney(item.amount, currency, { sign: true })}
            </T>
          </PressableScale>
        )}
        ListEmptyComponent={
          <T muted style={{ textAlign: 'center', paddingVertical: 20 }}>
            {t('accounts.noHistory')}
          </T>
        }
        ListFooterComponent={
          txns.length > 0 ? (
            <T v="caption" faint style={{ marginTop: 12, paddingBottom: insets.bottom }}>
              {t('accounts.historyHint')}
            </T>
          ) : undefined
        }
      />
      {fixing && (
        <AmountSheet
          visible
          title={t('accounts.fixTitle', { name: account.name })}
          subtitle={t('accounts.fixSub', { amount: formatMoney(bal, currency) })}
          initial={Math.max(0, bal)}
          confirmLabel={t('common.save')}
          allowZero
          onConfirm={(real) => {
            setRealBalance(account.id, real - bal, t('accounts.adjustment'));
            setFixing(false);
            haptic.success();
          }}
          onClose={() => setFixing(false)}
        />
      )}
    </View>
  );
}
