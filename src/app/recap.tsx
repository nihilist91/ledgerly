import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Button, Card, IconButton, ProgressBar, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { formatMonth } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import { monthRecap } from '@/lib/recap';
import { monthKey, shiftMonth } from '@/lib/wallet';
import { CATEGORY_META } from '@/lib/walletTypes';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

function Tile({ icon, label, value, color, sub }: { icon: IconName; label: string; value: string; color: string; sub?: string }) {
  const c = useTheme();
  return (
    <Card style={{ flex: 1, padding: 14 }}>
      <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: color + '1F', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <T v="caption" muted style={{ marginTop: 10 }}>
        {label}
      </T>
      <T v="money" style={{ fontSize: 18, marginTop: 2 }} color={c.text} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
      {sub ? (
        <T v="caption" faint style={{ marginTop: 2 }}>
          {sub}
        </T>
      ) : null}
    </Card>
  );
}

export default function Recap() {
  const params = useLocalSearchParams<{ month?: string }>();
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const { expenses, incomes, incomeReceipts, jarMoves } = useMoney();
  const [thisMonth] = useState(() => monthKey(Date.now()));
  const [key, setKey] = useState(params.month ?? shiftMonth(thisMonth, -1));
  const r = useMemo(() => monthRecap(key, { expenses, incomes, receipts: incomeReceipts, jarMoves }), [key, expenses, incomes, incomeReceipts, jarMoves]);
  const left = r.income - r.spent;
  const delta = r.prevSpent ? (r.spent - r.prevSpent) / r.prevSpent : null;
  const fmt = (v: number) => formatMoney(v, currency);

  const share = () =>
    Share.share({
      message: [
        `📊 ${formatMonth(key)}`,
        `${t('recap.income')}: ${fmt(r.income)}`,
        `${t('recap.spent')}: ${fmt(r.spent)}`,
        `${t('recap.left')}: ${fmt(left)}`,
        ...r.top.slice(0, 3).map((x) => `• ${t(`cat.${x.category}`)}: ${fmt(x.amount)}`),
      ].join('\n'),
    });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: t('recap.title') }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" label="‹" size={18} onPress={() => setKey(shiftMonth(key, -1))} />
        <T v="h2">{formatMonth(key)}</T>
        <IconButton icon="chevron-forward" label="›" size={18} color={key < thisMonth ? c.text : c.textFaint} onPress={() => key < thisMonth && setKey(shiftMonth(key, 1))} />
      </View>

      <Animated.View entering={FadeInDown.duration(400)}>
        <Card style={{ marginTop: 14, borderRadius: radius.xl, padding: 20 }}>
          <T v="caption" muted>
            {left >= 0 ? t('recap.leftOver') : t('recap.overspent')}
          </T>
          <T v="display" color={left >= 0 ? c.owed : c.owe}>
            {formatMoney(left, currency, { sign: true })}
          </T>
          <View style={{ marginTop: 14 }}>
            <ProgressBar value={r.income ? r.spent / r.income : 0} color={r.spent > r.income ? c.owe : c.primary} height={10} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <T v="caption" muted>
              {t('recap.spent')} {fmt(r.spent)}
            </T>
            <T v="caption" muted>
              {t('recap.income')} {fmt(r.income)}
              {r.incomeIsEstimate ? ' *' : ''}
            </T>
          </View>
          {r.incomeIsEstimate && (
            <T v="caption" faint style={{ marginTop: 6 }}>
              * {t('recap.estimate')}
            </T>
          )}
        </Card>
      </Animated.View>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Tile
          icon="trending-up"
          label={t('recap.vsLast')}
          value={delta === null ? '—' : `${delta >= 0 ? '▲' : '▼'} ${Math.round(Math.abs(delta) * 100)}%`}
          color={delta !== null && delta > 0 ? c.owe : c.owed}
          sub={r.prevSpent ? fmt(r.prevSpent) : undefined}
        />
        <Tile icon="basket-outline" label={t('tabs.souk')} value={fmt(r.souk)} color={c.owed} sub={t('recap.trips', { n: r.soukTrips })} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Tile icon="swap-horizontal-outline" label={t('cat.debt')} value={fmt(r.debtPaid)} color={c.owe} sub={t('recap.billsPaid', { n: r.billsPaid })} />
        <Tile icon="trophy-outline" label={t('jars.title')} value={fmt(r.saved)} color={c.primary} />
      </View>

      <T v="h2" style={{ marginTop: 24, marginBottom: 10 }}>
        {t('recap.where')}
      </T>
      {r.top.length === 0 ? (
        <T muted>{t('wallet.noSpending')}</T>
      ) : (
        <Card padded={false}>
          {r.top.slice(0, 6).map((x, i) => {
            const meta = CATEGORY_META[x.category];
            return (
              <View key={x.category} style={{ padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name={meta.icon as IconName} size={18} color={meta.color} />
                  <T v="label" style={{ flex: 1, marginStart: 10 }}>
                    {i === 0 ? '🏅 ' : ''}
                    {t(`cat.${x.category}`)}
                  </T>
                  <T v="money" style={{ fontSize: 15 }}>
                    {fmt(x.amount)}
                  </T>
                </View>
                <View style={{ marginTop: 8 }}>
                  <ProgressBar value={x.amount / Math.max(1, r.spent)} color={meta.color} height={4} />
                </View>
              </View>
            );
          })}
        </Card>
      )}
      {r.biggest && (
        <T v="caption" muted style={{ marginTop: 10 }}>
          {t('recap.biggest', { name: r.biggest.name, amount: fmt(r.biggest.amount) })}
        </T>
      )}

      <Button title={t('recap.share')} icon="share-outline" kind="soft" onPress={share} style={{ marginTop: 22 }} />
    </ScrollView>
  );
}
