import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useMemo } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Avatar } from '@/components/Avatar';
import { KarmaRing } from '@/components/KarmaBadge';
import { Button, Card, EmptyState, PressableScale, ProgressBar, SectionHeader, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { firstName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

function Stat({ label, value, sub, icon, color }: { label: string; value: string; sub?: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string }) {
  return (
    <Card style={{ flex: 1, padding: 14 }}>
      <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: color + '1F', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <T v="caption" muted style={{ marginTop: 10 }}>
        {label}
      </T>
      <T v="money" style={{ fontSize: 19, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
      {sub && (
        <T v="caption" faint style={{ marginTop: 2 }}>
          {sub}
        </T>
      )}
    </Card>
  );
}

export default function Insights() {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const netOut = useLedger((s) => s.netOut);
  const { summaries, loans } = useSnapshot();

  const stats = useMemo(() => {
    const lent = [...loans.values()].filter((l) => l.direction === 'lent');
    const totalLent = lent.reduce((s, l) => s + l.amount, 0);
    const recovered = lent.reduce((s, l) => s + l.paid, 0);
    const settled = lent.filter((l) => l.settledAt);
    const avgDays = settled.length ? settled.reduce((s, l) => s + (l.settledAt! - l.date) / DAY, 0) / settled.length : null;
    const borrowed = [...loans.values()].filter((l) => l.direction === 'borrowed');
    const totalBorrowed = borrowed.reduce((s, l) => s + l.amount, 0);
    const repaid = borrowed.reduce((s, l) => s + l.paid, 0);
    return { totalLent, recovered, avgDays, totalBorrowed, repaid, settledCount: settled.length };
  }, [loans]);

  const ranked = summaries.filter((s) => s.karma).sort((a, b) => b.karma!.score - a.karma!.score);
  const mutual = summaries.filter((s) => s.owedToMe > 0 && s.iOwe > 0);

  const confirmNetOut = (personId: string, name: string, offset: number) => {
    Alert.alert(
      t('netout.title'),
      t('netout.body', { name, amount: formatMoney(offset, currency) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('netout.confirm'),
          onPress: () => {
            netOut(personId);
            haptic.success();
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 18, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: t('insights.title') }} />
      <T muted>{t('insights.private')}</T>

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
        <Stat
          label={t('insights.recovered')}
          value={stats.totalLent ? `${Math.round((stats.recovered / stats.totalLent) * 100)}%` : '—'}
          sub={t('insights.of', { a: formatMoney(stats.recovered, currency, { compact: true }), b: formatMoney(stats.totalLent, currency, { compact: true }) })}
          icon="arrow-down-circle-outline"
          color={c.owed}
        />
        <Stat
          label={t('insights.avgPayback')}
          value={stats.avgDays === null ? '—' : t('insights.nDays', { n: Math.round(stats.avgDays) })}
          sub={t('insights.settledLoans', { n: stats.settledCount })}
          icon="speedometer-outline"
          color={c.primary}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        <Stat
          label={t('insights.youRepaid')}
          value={stats.totalBorrowed ? `${Math.round((stats.repaid / stats.totalBorrowed) * 100)}%` : '—'}
          sub={t('insights.of', { a: formatMoney(stats.repaid, currency, { compact: true }), b: formatMoney(stats.totalBorrowed, currency, { compact: true }) })}
          icon="arrow-up-circle-outline"
          color={c.owe}
        />
        <Stat label={t('tabs.people')} value={String(summaries.length)} sub={t('insights.withOpen', { n: summaries.filter((s) => s.activeLoans.length).length })} icon="people-outline" color={c.amber} />
      </View>

      {mutual.length > 0 && (
        <>
          <SectionHeader title={t('netout.title')} />
          {mutual.map((s, i) => {
            const offset = Math.min(s.owedToMe, s.iOwe);
            return (
              <Animated.View key={s.person.id} entering={FadeInDown.delay(i * 50)}>
                <Card style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Avatar person={s.person} size={40} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <T v="label">{s.person.name}</T>
                      <T v="caption" muted>
                        {t('insights.mutualLine', { a: formatMoney(s.owedToMe, currency), b: formatMoney(s.iOwe, currency) })}
                      </T>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 12, marginTop: 12 }}>
                    <Ionicons name="git-merge-outline" size={18} color={c.primary} />
                    <T style={{ marginLeft: 8, flex: 1 }}>
                      {t('netout.after')}{' '}
                      <T v="label" color={s.net >= 0 ? c.owed : c.owe}>
                        {s.net === 0 ? t('netout.square') : s.net > 0 ? t('netout.theyOwe', { name: firstName(s.person.name), amount: formatMoney(s.net, currency) }) : t('netout.youOwe', { amount: formatMoney(-s.net, currency) })}
                      </T>
                    </T>
                  </View>
                  <Button title={t('netout.button', { amount: formatMoney(offset, currency) })} icon="flash-outline" onPress={() => confirmNetOut(s.person.id, s.person.name, offset)} style={{ marginTop: 12, height: 46 }} />
                </Card>
              </Animated.View>
            );
          })}
        </>
      )}

      <SectionHeader title={t('insights.scores')} />
      {ranked.length === 0 ? (
        <Card>
          <EmptyState icon="ribbon-outline" title={t('insights.noScores')} body={t('insights.noScoresBody')} />
        </Card>
      ) : (
        <Card padded={false}>
          {ranked.map((s, i) => {
            const k = s.karma!;
            return (
              <PressableScale
                key={s.person.id}
                onPress={() => router.push({ pathname: '/person/[id]', params: { id: s.person.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
              >
                <KarmaRing karma={k} size={46} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <T v="label">
                    {s.person.name} {k.emoji}
                  </T>
                  <T v="caption" muted>
                    {t(`karma.${k.tier}`)}
                    {k.avgDays !== null ? ` · ${t('insights.daysPayback', { n: Math.round(k.avgDays) })}` : ''}
                    {k.onTimeRate !== null ? ` · ${t('insights.onTime', { n: Math.round(k.onTimeRate * 100) })}` : ''}
                  </T>
                  <View style={{ marginTop: 6 }}>
                    <ProgressBar value={k.score / 100} color={k.score >= 70 ? c.owed : k.score >= 50 ? c.amber : c.owe} height={4} />
                  </View>
                </View>
                {k.streak >= 2 && (
                  <View style={{ marginLeft: 10, alignItems: 'center' }}>
                    <T style={{ fontSize: 18 }}>🔥</T>
                    <T v="caption" muted>
                      {k.streak}
                    </T>
                  </View>
                )}
              </PressableScale>
            );
          })}
        </Card>
      )}

      <Card style={{ marginTop: 14, backgroundColor: c.primarySoft }}>
        <T v="label" color={c.primary}>
          {t('insights.howTitle')}
        </T>
        <T v="caption" muted style={{ marginTop: 6, lineHeight: 18 }}>
          {t('insights.howBody')}
        </T>
      </Card>
    </ScrollView>
  );
}
