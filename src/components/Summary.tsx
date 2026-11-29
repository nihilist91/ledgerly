import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useT } from '@/i18n/useT';
import { formatMoney } from '@/lib/money';
import { radius, useTheme } from '@/theme';
import { Card, ProgressBar, T } from './ui';

export function NetBalanceCard({ owedToMe, iOwe, currency, activeCount, overdueCount }: { owedToMe: number; iOwe: number; currency: string; activeCount: number; overdueCount: number }) {
  const c = useTheme();
  const t = useT();
  const net = owedToMe - iOwe;
  const positive = net > 0;
  const zero = net === 0;
  const tone = zero ? c.textMuted : positive ? c.owed : c.owe;
  const total = owedToMe + iOwe;
  const share = total === 0 ? 0.5 : owedToMe / total;

  return (
    <Animated.View entering={FadeInDown.duration(450).springify()}>
      <Card style={{ padding: 20, borderRadius: radius.xl, overflow: 'hidden' }}>
        <View style={[styles.blob, { backgroundColor: tone + (c.dark ? '22' : '14') }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="label" muted>
            {t('home.netBalance')}
          </T>
          <View style={[styles.indicator, { backgroundColor: tone + '22' }]}>
            <Ionicons name={zero ? 'remove' : positive ? 'trending-up' : 'trending-down'} size={14} color={tone} />
            <T v="caption" color={tone} style={{ marginLeft: 4, fontWeight: '700' }}>
              {zero ? t('home.allSquare') : positive ? t('home.netPositive') : t('home.netNegative')}
            </T>
          </View>
        </View>
        <T v="display" color={zero ? c.text : tone} style={{ marginTop: 6 }} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(net, currency, { sign: true })}
        </T>
        <T muted v="caption" style={{ marginTop: 2 }}>
          {activeCount === 0 ? t('home.noOpen') : t('home.openDebts', { n: activeCount }) + (overdueCount ? ` · ${t('home.overdueN', { n: overdueCount })}` : '')}
        </T>

        <View style={{ marginTop: 18, flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
          {total > 0 && (
            <>
              <View style={{ flex: share, backgroundColor: c.owed }} />
              <View style={{ width: 3 }} />
              <View style={{ flex: 1 - share, backgroundColor: c.owe }} />
            </>
          )}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <T v="caption" color={c.owed}>
            {t('home.pctOwed', { n: total ? Math.round(share * 100) : 0 })}
          </T>
          <T v="caption" color={c.owe}>
            {t('home.pctOwe', { n: total ? 100 - Math.round(share * 100) : 0 })}
          </T>
        </View>
      </Card>
    </Animated.View>
  );
}

export function TotalCard({ kind, amount, currency, people, delay = 0 }: { kind: 'owed' | 'owe'; amount: number; currency: string; people: number; delay?: number }) {
  const c = useTheme();
  const t = useT();
  const owed = kind === 'owed';
  const fg = owed ? c.owed : c.owe;
  const bg = owed ? c.owedSoft : c.oweSoft;
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(450).springify()} style={{ flex: 1 }}>
      <View style={[styles.total, { backgroundColor: bg }]}>
        <View style={[styles.totalIcon, { backgroundColor: fg + '26' }]}>
          <Ionicons name={owed ? 'arrow-down' : 'arrow-up'} size={16} color={fg} />
        </View>
        <T v="caption" color={owed ? c.owedStrong : c.oweStrong} style={{ marginTop: 12, fontWeight: '600' }}>
          {owed ? t('home.owedToMe') : t('home.iOwe')}
        </T>
        <T v="money" color={owed ? c.owedStrong : c.oweStrong} style={{ fontSize: 22, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(amount, currency)}
        </T>
        <T v="caption" color={fg} style={{ marginTop: 2, opacity: 0.85 }}>
          {people === 0 ? t('home.nobody') : t('home.nPeople', { n: people })}
        </T>
      </View>
    </Animated.View>
  );
}

export function RepaymentProgress({ paid, total, color }: { paid: number; total: number; color: string }) {
  return <ProgressBar value={total ? paid / total : 0} color={color} />;
}

const styles = StyleSheet.create({
  blob: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -110, right: -70 },
  indicator: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  total: { borderRadius: radius.lg, padding: 16 },
  totalIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
