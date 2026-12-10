import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useT } from '@/i18n/useT';
import { budgetWarning } from '@/lib/budgetAlert';
import { formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { regularStats, type RegularStats } from '@/lib/regulars';
import { CATEGORY_META } from '@/lib/walletTypes';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';
import { AmountSheet } from './Sheets';
import { Card, PressableScale, SectionHeader, T, type IconName } from './ui';

/** One-line summary under a regular's name. */
export function useRegularLine() {
  const t = useT();
  const currency = useCurrency();
  return (s: RegularStats) => {
    if (!s.count) return t('regulars.never');
    if (s.regular.kind === 'pot') {
      const since = s.daysSince === 0 ? t('regulars.today') : t('regulars.daysAgo', { n: s.daysSince ?? 0 });
      return s.avgGap ? t('regulars.potLine', { since, n: s.avgGap }) : t('regulars.potLineFirst', { since });
    }
    return t('regulars.eachLine', { n: s.monthCount, amount: formatMoney(s.monthTotal, currency) });
  };
}

/** Wallet section: football, office breakfast… one tap to log a payment. */
export function RegularsSection() {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const regulars = useMoney((s) => s.regulars);
  const expenses = useMoney((s) => s.expenses);
  const payRegular = useMoney((s) => s.payRegular);
  const defaultAccount = useDefaultAccountId();
  const line = useRegularLine();
  const [now] = useState(() => Date.now());
  const [paying, setPaying] = useState<RegularStats | null>(null);
  const rows = useMemo(() => regulars.filter((r) => r.active).map((r) => regularStats(r, expenses, now)), [regulars, expenses, now]);

  return (
    <>
      <SectionHeader title={t('regulars.title')} action={t('common.addShort')} onAction={() => router.push('/regular-form')} />
      {rows.length === 0 ? (
        <PressableScale onPress={() => router.push('/regular-form')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="football-outline" size={20} color={c.primary} />
            <T muted style={{ marginStart: 10, flex: 1 }}>
              {t('regulars.empty')}
            </T>
          </Card>
        </PressableScale>
      ) : (
        <Card padded={false}>
          {rows.map((s, i) => {
            const color = CATEGORY_META[s.regular.category].color;
            const due = s.nextAround !== null && s.nextAround <= now;
            return (
              <PressableScale
                key={s.regular.id}
                onPress={() => router.push({ pathname: '/regular/[id]', params: { id: s.regular.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
              >
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={s.regular.icon as IconName} size={19} color={color} />
                </View>
                <View style={{ flex: 1, marginStart: 12 }}>
                  <T v="label" numberOfLines={1}>
                    {s.regular.name}
                  </T>
                  <T v="caption" color={due ? c.owe : c.textMuted} numberOfLines={2}>
                    {line(s)}
                    {due && s.nextAround ? ' · ' + t('regulars.dueAround', { date: formatDate(s.nextAround) }) : ''}
                  </T>
                </View>
                <PressableScale
                  onPress={() => setPaying(s)}
                  style={{ paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
                >
                  <Ionicons name="add" size={15} color={c.onPrimary} />
                  <T v="caption" color={c.onPrimary} style={{ fontWeight: '700', marginStart: 2 }}>
                    {formatMoney(s.regular.amount, currency)}
                  </T>
                </PressableScale>
              </PressableScale>
            );
          })}
        </Card>
      )}
      {paying && (
        <AmountSheet
          visible
          title={paying.regular.name}
          subtitle={paying.regular.kind === 'pot' ? t('regulars.topUpSub') : t('regulars.paySub')}
          initial={paying.regular.amount}
          confirmLabel={paying.regular.kind === 'pot' ? t('regulars.topUp') : t('regulars.pay')}
          account={{ initial: paying.regular.accountId ?? defaultAccount, label: t('accounts.paidFrom') }}
          onConfirm={(amt, acc) => {
            const crossed = payRegular(paying.regular, amt, acc);
            setPaying(null);
            haptic.success();
            budgetWarning(crossed, t, currency);
          }}
          onClose={() => setPaying(null)}
        />
      )}
    </>
  );
}
