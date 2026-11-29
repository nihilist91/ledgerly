import { router } from 'expo-router';
import { View } from 'react-native';
import { useT } from '@/i18n/useT';
import { relativeDay } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import type { PersonSummary } from '@/lib/types';
import { radius, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { SwipeRow } from './SwipeRow';
import { PressableScale, T } from './ui';

export function PersonRow({ s, currency }: { s: PersonSummary; currency: string }) {
  const c = useTheme();
  const t = useT();
  const { person, net, owedToMe, iOwe, activeLoans, karma } = s;
  const settled = activeLoans.length === 0;
  const tone = net > 0 ? c.owed : net < 0 ? c.owe : c.textMuted;
  const overdue = activeLoans.some((l) => l.overdue);
  const mixed = owedToMe > 0 && iOwe > 0;

  const settleDirection = net >= 0 ? 'lent' : 'borrowed';

  return (
    <SwipeRow
      left={
        settled
          ? undefined
          : {
              icon: 'checkmark-done',
              label: t('action.settle'),
              color: c.owed,
              onPress: () => router.push({ pathname: '/settle', params: { personId: person.id, direction: settleDirection } }),
            }
      }
      right={[
        { icon: 'create-outline', label: t('action.edit'), color: c.primary, onPress: () => router.push({ pathname: '/contact-form', params: { id: person.id } }) },
        ...(owedToMe > 0 ? [{ icon: 'chatbubble-ellipses-outline' as const, label: t('action.remind'), color: c.amber, onPress: () => router.push({ pathname: '/remind', params: { personId: person.id } }) }] : []),
      ]}
    >
      <PressableScale
        onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.lg, padding: 14, borderWidth: c.dark ? 0.5 : 0, borderColor: c.border }}
      >
        <Avatar person={person} size={46} ring={overdue ? c.owe : undefined} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T v="label" style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
              {person.name}
            </T>
            {karma && <T style={{ marginLeft: 6, fontSize: 13 }}>{karma.emoji}</T>}
          </View>
          <T v="caption" muted style={{ marginTop: 2 }} numberOfLines={1}>
            {settled
              ? `${t('people.allSettled')} · ${relativeDay(s.lastActivity)}`
              : mixed
                ? t('people.bothWays')
                : `${t('people.nOpen', { n: activeLoans.length })} · ${relativeDay(s.lastActivity)}${overdue ? ` · ${t('status.overdue')}` : ''}`}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T v="money" color={tone}>
            {settled ? '—' : formatMoney(Math.abs(net), currency)}
          </T>
          {!settled && (
            <T v="caption" color={tone} style={{ marginTop: 2, opacity: 0.85 }}>
              {net > 0 ? t('people.owesYou') : net < 0 ? t('people.youOwe') : t('people.even')}
            </T>
          )}
        </View>
      </PressableScale>
    </SwipeRow>
  );
}
