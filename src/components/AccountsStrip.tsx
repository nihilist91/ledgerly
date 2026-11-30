import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n/useT';
import { formatMoney } from '@/lib/money';
import { ACCOUNT_ICON } from '@/lib/walletTypes';
import { useBalances } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';
import { Card, PressableScale, T, type IconName } from './ui';

/** Top of the Wallet: total across accounts + one card per account + Transfer button. */
export function AccountsStrip() {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const accounts = useMoney((s) => s.accounts).filter((a) => !a.archived);
  const { map, total } = useBalances();

  if (!accounts.length) {
    return (
      <PressableScale onPress={() => router.push('/account-form')} style={{ marginTop: 14 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="business-outline" size={20} color={c.primary} />
          <T muted style={{ marginStart: 10, flex: 1 }}>
            {t('accounts.empty')}
          </T>
          <Ionicons name="add-circle" size={24} color={c.primary} />
        </Card>
      </PressableScale>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(300)} style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <T v="caption" muted>
            {t('accounts.total')}
          </T>
          <T v="money" style={{ fontSize: 24 }} color={total < 0 ? c.owe : c.text}>
            {formatMoney(total, currency)}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <PressableScale
            onPress={() => router.push('/transfer')}
            style={{ flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c.primarySoft }}
          >
            <Ionicons name="swap-horizontal" size={16} color={c.primary} />
            <T v="caption" color={c.primary} style={{ marginStart: 6, fontWeight: '700' }}>
              {t('accounts.transfer')}
            </T>
          </PressableScale>
          <PressableScale onPress={() => router.push('/account-form')} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={20} color={c.text} />
          </PressableScale>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 10 }}>
        {accounts.map((a) => {
          const bal = map.get(a.id) ?? 0;
          return (
            <PressableScale
              key={a.id}
              onPress={() => router.push({ pathname: '/account/[id]', params: { id: a.id } })}
              style={{ width: 150, padding: 14, borderRadius: radius.lg, backgroundColor: a.color + (c.dark ? '2A' : '1A') }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name={ACCOUNT_ICON[a.kind] as IconName} size={16} color={a.color} />
                <T v="caption" style={{ marginStart: 6, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                  {a.name}
                </T>
              </View>
              <T v="money" color={bal < 0 ? c.owe : a.color} style={{ marginTop: 8, fontSize: 17 }} numberOfLines={1} adjustsFontSizeToFit>
                {formatMoney(bal, currency)}
              </T>
            </PressableScale>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}
