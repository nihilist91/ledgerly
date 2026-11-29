import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useT } from '@/i18n/useT';
import { dueLabel, firstName, formatDate, relativeDay } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import type { Entry, LoanView } from '@/lib/types';
import { useLedger } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';
import { SwipeRow } from './SwipeRow';
import { PressableScale, ProgressBar, StatusTag, T } from './ui';

export type LedgerRow = { kind: 'loan'; loan: LoanView } | { kind: 'payment'; entry: Entry; loan?: LoanView } | { kind: 'note'; entry: Entry } | { kind: 'day'; ts: number; key: string };

/**
 * Chat-style alignment: money leaving me sits on the right, money coming to me on the left.
 *  - lent loan → right   · borrowed loan → left
 *  - repayment to me (on a lent loan) → left · my repayment (on a borrowed loan) → right
 */
export function LedgerItem({ row, currency, personName, index }: { row: LedgerRow; currency: string; personName: string; index: number }) {
  const c = useTheme();
  const t = useT();
  const removeEntry = useLedger((s) => s.removeEntry);

  if (row.kind === 'day') {
    return (
      <View style={{ alignItems: 'center', marginVertical: 10 }}>
        <View style={{ backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill }}>
          <T v="caption" muted>
            {relativeDay(row.ts) === formatDate(row.ts) ? formatDate(row.ts, true) : relativeDay(row.ts)}
          </T>
        </View>
      </View>
    );
  }

  if (row.kind === 'note') {
    return (
      <Animated.View entering={FadeInUp.delay(Math.min(index, 8) * 30)} style={{ alignItems: 'center', marginVertical: 6, paddingHorizontal: 40 }}>
        <PressableScale
          onLongPress={() =>
            Alert.alert(t('ledger.deleteNote'), row.entry.note ?? '', [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.delete'), style: 'destructive', onPress: () => removeEntry(row.entry.id) },
            ])
          }
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 }}
        >
          <Ionicons name="document-text-outline" size={14} color={c.textMuted} />
          <T v="caption" muted style={{ marginLeft: 6, flexShrink: 1 }}>
            {row.entry.note}
          </T>
        </PressableScale>
      </Animated.View>
    );
  }

  if (row.kind === 'payment') {
    const e = row.entry;
    const toMe = e.direction === 'lent';
    const fg = toMe ? c.owed : c.owe;
    return (
      <Animated.View entering={FadeInUp.delay(Math.min(index, 8) * 30)} style={{ alignItems: toMe ? 'flex-start' : 'flex-end', marginVertical: 4 }}>
        <PressableScale
          onLongPress={() =>
            Alert.alert(t('ledger.undoRepayment'), `${formatMoney(e.amount, currency)} · ${formatDate(e.date)}`, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.undo'), style: 'destructive', onPress: () => removeEntry(e.id) },
            ])
          }
          style={{
            maxWidth: '78%',
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: radius.lg,
            paddingHorizontal: 12,
            paddingVertical: 9,
            backgroundColor: toMe ? c.owedSoft : c.oweSoft,
            borderBottomLeftRadius: toMe ? 6 : radius.lg,
            borderBottomRightRadius: toMe ? radius.lg : 6,
          }}
        >
          <Ionicons name={toMe ? 'arrow-down-circle' : 'arrow-up-circle'} size={18} color={fg} />
          <View style={{ marginLeft: 8, flexShrink: 1 }}>
            <T v="label" color={toMe ? c.owedStrong : c.oweStrong}>
              {toMe ? t('ledger.theyPaidBack', { name: firstName(personName), amount: formatMoney(e.amount, currency) }) : t('ledger.youPaidBack', { amount: formatMoney(e.amount, currency) })}
            </T>
            <T v="caption" color={fg} style={{ opacity: 0.85 }}>
              {e.note ? `${e.note} · ` : ''}
              {row.loan?.note ? `“${row.loan.note}” · ` : ''}
              {relativeDay(e.date)}
            </T>
          </View>
        </PressableScale>
      </Animated.View>
    );
  }

  const l = row.loan;
  const mine = l.direction === 'lent'; // money left me
  const accent = mine ? c.owed : c.owe;
  const strong = mine ? c.owedStrong : c.oweStrong;
  const settled = l.status === 'settled';

  return (
    <Animated.View entering={FadeInUp.delay(Math.min(index, 8) * 30)} style={{ marginVertical: 5, alignItems: mine ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: '82%' }}>
        <SwipeRow
          left={
            settled
              ? undefined
              : { icon: 'checkmark-done', label: t('action.settle'), color: c.owed, onPress: () => router.push({ pathname: '/settle', params: { loanId: l.id } }) }
          }
          right={[
            { icon: 'create-outline', label: t('action.edit'), color: c.primary, onPress: () => router.push({ pathname: '/add', params: { editId: l.id } }) },
            ...(mine && !settled
              ? [{ icon: 'chatbubble-ellipses-outline' as const, label: t('action.remind'), color: c.amber, onPress: () => router.push({ pathname: '/remind', params: { personId: l.personId, loanId: l.id } }) }]
              : []),
          ]}
        >
          <PressableScale
            onPress={() => router.push({ pathname: '/add', params: { editId: l.id } })}
            style={{
              backgroundColor: c.surface,
              borderRadius: radius.lg,
              borderBottomRightRadius: mine ? 6 : radius.lg,
              borderBottomLeftRadius: mine ? radius.lg : 6,
              padding: 14,
              borderWidth: 1,
              borderColor: settled ? c.border : accent + '55',
              opacity: settled ? 0.78 : 1,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="caption" color={strong} style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                {mine ? t('ledger.youLent') : t('ledger.youBorrowed')}
              </T>
              <StatusTag status={l.status} overdue={l.overdue} />
            </View>
            <T v="money" style={{ fontSize: 24, marginTop: 6, textDecorationLine: settled ? 'line-through' : 'none' }} color={settled ? c.textMuted : c.text}>
              {formatMoney(l.amount, currency)}
            </T>
            {l.note ? (
              <T muted style={{ marginTop: 2 }} numberOfLines={2}>
                {l.note}
              </T>
            ) : null}
            {l.paid > 0 && !settled && (
              <View style={{ marginTop: 10 }}>
                <ProgressBar value={l.paid / l.amount} color={accent} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                  <T v="caption" muted>
                    {t('ledger.back', { amount: formatMoney(l.paid, currency) })}
                  </T>
                  <T v="caption" color={strong} style={{ fontWeight: '700' }}>
                    {t('ledger.left', { amount: formatMoney(l.remaining, currency) })}
                  </T>
                </View>
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <Ionicons name="time-outline" size={13} color={c.textFaint} />
              <T v="caption" faint style={{ marginLeft: 4 }}>
                {formatDate(l.date)}
              </T>
              {l.dueDate && !settled && (
                <>
                  <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: c.textFaint, marginHorizontal: 6 }} />
                  <T v="caption" color={l.overdue ? c.owe : c.textFaint} style={{ fontWeight: l.overdue ? '700' : '500' }}>
                    {dueLabel(l.dueDate)}
                  </T>
                </>
              )}
              {settled && l.settledAt && (
                <T v="caption" color={c.owed} style={{ marginLeft: 8 }}>
                  ✓ {t('status.settled')} · {relativeDay(l.settledAt)}
                </T>
              )}
            </View>
          </PressableScale>
        </SwipeRow>
      </View>
    </Animated.View>
  );
}
