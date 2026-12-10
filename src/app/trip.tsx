import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountKeypad } from '@/components/AmountKeypad';
import { AmountSheet, PurchaseSheet } from '@/components/Sheets';
import { Button, Card, Chip, IconButton, PressableScale, ProgressBar, SectionHeader, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { budgetWarning } from '@/lib/budgetAlert';
import { evaluateLive } from '@/lib/calc';
import { formatDate, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney, toMinor } from '@/lib/money';
import { activeTrip, normName, priceChange, priceHistory, pricePoint, tripLogged, tripSpent } from '@/lib/wallet';
import type { Expense } from '@/lib/walletTypes';
import { UNLOGGED } from '@/lib/walletTypes';
import { AccountPicker } from '@/components/AccountPicker';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

type Sheet = { kind: 'add'; name?: string } | { kind: 'edit'; expense: Expense } | { kind: 'finish' } | { kind: 'cash' } | null;

export default function TripScreen() {
  const params = useLocalSearchParams<{ id?: string; start?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { trips, expenses, shopping } = useMoney();
  const { startTrip, endTrip, addExpense, updateExpense, removeExpense, toggleItem, removeTrip, updateTrip } = useMoney.getState();
  const [cashExpr, setCashExpr] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [sheetKey, setSheetKey] = useState(0);
  const cashAccount = useDefaultAccountId('cash');
  const accounts = useMoney((s) => s.accounts);
  const [startAccount, setStartAccount] = useState<string | null>(cashAccount);

  const trip = params.id ? trips.find((x) => x.id === params.id) : activeTrip(trips);
  const open = (s: Sheet) => {
    setSheetKey((k) => k + 1);
    setSheet(s);
  };

  // ---------- start view ----------
  if (!trip) {
    const cash = toMinor(evaluateLive(cashExpr) ?? 0);
    const begin = (amount: number | null) => {
      startTrip(amount, startAccount);
      haptic.success();
    };
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="close" label={t('common.back')} onPress={() => router.back()} />
          <T v="label" style={{ flex: 1, textAlign: 'center' }}>
            {t('trip.title')}
          </T>
          <View style={{ width: 42 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <T v="h2" style={{ textAlign: 'center' }}>
            {t('trip.howMuchCash')}
          </T>
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 4 }}>
            {t('trip.howMuchCashHint')}
          </T>
          <AmountKeypad value={cashExpr} onChange={setCashExpr} currency={currency} accent={c.owed} />
          <AccountPicker value={startAccount} onChange={setStartAccount} label={t('accounts.tripFrom')} />
          {accounts.find((a) => a.id === startAccount && a.kind !== 'cash') && (
            <T v="caption" muted style={{ marginTop: 8 }}>
              {t('trip.withdrawHint')}
            </T>
          )}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Button title={t('trip.noCount')} kind="soft" onPress={() => begin(null)} style={{ flex: 1 }} />
            <Button title={t('trip.go')} icon="play" color={c.owed} onPress={() => begin(cash)} disabled={cash <= 0} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    );
  }

  // ---------- trip view ----------
  const active = trip.endedAt === null;
  const items = expenses.filter((e) => e.tripId === trip.id).sort((a, b) => a.createdAt - b.createdAt);
  const spent = tripSpent(expenses, trip.id);
  const logged = tripLogged(expenses, trip.id);
  const left = trip.cashStart !== null ? trip.cashStart - spent : null;
  const pending = shopping.filter((i) => !i.done);

  const savePurchase = (v: { name: string; qty: string; amount: number }) => {
    if (sheet?.kind === 'edit') {
      updateExpense({ ...sheet.expense, name: v.name, qty: v.qty || null, amount: v.amount });
    } else {
      const crossed = addExpense({
        name: v.name,
        qty: v.qty,
        amount: v.amount,
        category: 'food',
        tripId: trip.id,
        accountId: trip.accountId ?? null,
        date: active ? undefined : (trip.endedAt ?? undefined),
      });
      setTimeout(() => budgetWarning(crossed, t, currency), 400);
      // A forgotten item explains part of the "not logged" money — shrink that row so totals don't double count.
      const unloggedRow = !active ? items.find((e) => e.name === UNLOGGED) : undefined;
      if (unloggedRow) {
        const rest = unloggedRow.amount - v.amount;
        if (rest > 0) updateExpense({ ...unloggedRow, amount: rest });
        else removeExpense(unloggedRow.id);
      }
      const match = shopping.find((i) => !i.done && normName(i.name) === normName(v.name));
      if (match) toggleItem(match.id, true);
    }
    haptic.success();
    setSheet(null);
  };

  const finish = (cashEnd: number | null) => {
    setSheet(null);
    const unlogged = endTrip(trip.id, cashEnd);
    haptic.success();
    Alert.alert(
      t('trip.doneTitle'),
      unlogged > 0
        ? t('trip.doneUnlogged', { spent: formatMoney(logged + unlogged, currency), unlogged: formatMoney(unlogged, currency) })
        : cashEnd !== null && trip.cashStart !== null && trip.cashStart - cashEnd < logged
          ? t('trip.doneMismatch')
          : t('trip.doneOk', { spent: formatMoney(logged, currency) }),
      [{ text: 'OK', onPress: () => router.back() }],
    );
  };

  const del = () =>
    Alert.alert(t('trip.deleteTitle'), t('trip.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeTrip(trip.id);
          router.back();
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="arrow-back" label={t('common.back')} onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="label">{active ? t('trip.title') : formatDate(trip.startedAt)}</T>
          <T v="caption" muted>
            {active ? t('trip.startedAt', { time: formatTime(trip.startedAt) }) : `${formatTime(trip.startedAt)} – ${formatTime(trip.endedAt!)}`}
          </T>
        </View>
        {active ? <View style={{ width: 42 }} /> : <IconButton icon="trash-outline" label={t('common.delete')} color={c.danger} onPress={del} />}
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
        <Animated.View entering={FadeInDown.duration(350)}>
          <Card style={{ borderRadius: radius.xl, padding: 20 }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}>
                <T v="caption" muted>
                  {t('trip.spent')}
                </T>
                <T v="display" style={{ fontSize: 32 }}>
                  {formatMoney(spent, currency)}
                </T>
              </View>
              {left !== null && (
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="caption" muted>
                    {active ? t('trip.leftInPocket') : t('trip.cameBack')}
                  </T>
                  <T v="display" color={left < 0 ? c.owe : c.owed} style={{ fontSize: 32 }}>
                    {formatMoney(active ? left : trip.cashEnd ?? left, currency)}
                  </T>
                </View>
              )}
            </View>
            {trip.cashStart !== null ? (
              <>
                <View style={{ marginTop: 14 }}>
                  <ProgressBar value={trip.cashStart ? spent / trip.cashStart : 0} color={left !== null && left < 0 ? c.owe : c.owed} height={8} />
                </View>
                <PressableScale onPress={() => open({ kind: 'cash' })} style={{ marginTop: 8 }}>
                  <T v="caption" muted>
                    {t('trip.took', { amount: formatMoney(trip.cashStart, currency) })} ✎
                  </T>
                </PressableScale>
              </>
            ) : (
              <PressableScale onPress={() => open({ kind: 'cash' })} style={{ marginTop: 10 }}>
                <T v="caption" color={c.primary} style={{ fontWeight: '700' }}>
                  + {t('trip.setCash')}
                </T>
              </PressableScale>
            )}
          </Card>
        </Animated.View>

        {active && pending.length > 0 && (
          <>
            <SectionHeader title={t('trip.stillOnList')} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {pending.map((i) => (
                <Chip key={i.id} label={i.qty ? `${i.name} · ${i.qty}` : i.name} icon="add" onPress={() => open({ kind: 'add', name: i.name })} />
              ))}
            </View>
          </>
        )}

        <SectionHeader title={t('trip.bought', { n: items.filter((e) => e.name !== UNLOGGED).length })} />
        {items.length === 0 ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 16 }}>
            {t('trip.nothingYet')}
          </T>
        ) : (
          <Card padded={false}>
            {items.map((e, idx) => {
              const isUnlogged = e.name === UNLOGGED;
              const prev = isUnlogged ? undefined : priceHistory(expenses, e.name, e.id).find((p) => p.date <= e.date);
              const ch = prev ? priceChange(pricePoint(e), prev) : null;
              return (
                <Animated.View key={e.id} entering={FadeIn} layout={LinearTransition}>
                  <PressableScale
                    onPress={() => (isUnlogged ? undefined : open({ kind: 'edit', expense: e }))}
                    onLongPress={() =>
                      Alert.alert(isUnlogged ? t('trip.unlogged') : e.name, formatMoney(e.amount, currency), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('common.delete'), style: 'destructive', onPress: () => removeExpense(e.id) },
                      ])
                    }
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: idx ? 0.5 : 0, borderTopColor: c.border }}
                  >
                    <Ionicons name={isUnlogged ? 'help-circle-outline' : 'checkmark-circle'} size={20} color={isUnlogged ? c.amber : c.owed} />
                    <View style={{ flex: 1, marginStart: 10 }}>
                      <T v="label" color={isUnlogged ? c.amber : undefined}>
                        {isUnlogged ? t('trip.unlogged') : e.name}
                        {e.qty ? <T muted>{`  ·  ${e.qty}`}</T> : null}
                      </T>
                      {isUnlogged ? (
                        <T v="caption" muted>
                          {t('trip.unloggedHint')}
                        </T>
                      ) : null}
                    </View>
                    {ch !== null && Math.abs(ch) >= 0.02 && (
                      <T v="caption" color={ch > 0 ? c.owe : c.owed} style={{ fontWeight: '700', marginEnd: 8 }}>
                        {ch > 0 ? '▲' : '▼'}
                        {Math.round(Math.abs(ch) * 100)}%
                      </T>
                    )}
                    <T v="money">{formatMoney(e.amount, currency)}</T>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </Card>
        )}
        {!active && (
          <T v="caption" faint style={{ marginTop: 8 }}>
            {t('trip.forgotHint')}
          </T>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 8, paddingBottom: insets.bottom + 14 }}>
        <Button title={active ? t('trip.addItem') : t('trip.addForgotten')} icon="add" kind={active ? 'soft' : 'primary'} onPress={() => open({ kind: 'add' })} style={{ flex: 1 }} />
        {active && <Button title={t('trip.finish')} icon="home-outline" color={c.owed} onPress={() => open({ kind: 'finish' })} style={{ flex: 1 }} />}
      </View>

      {(sheet?.kind === 'add' || sheet?.kind === 'edit') && (
        <PurchaseSheet
          key={sheetKey}
          visible
          initialName={sheet.kind === 'add' ? sheet.name : undefined}
          editing={sheet.kind === 'edit' ? sheet.expense : undefined}
          onSave={savePurchase}
          onDelete={
            sheet.kind === 'edit'
              ? () => {
                  removeExpense(sheet.expense.id);
                  setSheet(null);
                }
              : undefined
          }
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'finish' && (
        <AmountSheet
          key={sheetKey}
          visible
          title={t('trip.cashLeftTitle')}
          subtitle={trip.cashStart !== null ? t('trip.cashLeftHint', { amount: formatMoney(trip.cashStart, currency) }) : t('trip.cashLeftNoStart')}
          confirmLabel={t('trip.finish')}
          accent={c.owed}
          allowZero
          secondary={{ label: t('trip.dontKnow'), onPress: () => finish(null) }}
          onConfirm={(v) => finish(trip.cashStart !== null ? v : null)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'cash' && (
        <AmountSheet
          key={sheetKey}
          visible
          title={t('trip.howMuchCash')}
          initial={trip.cashStart ?? undefined}
          confirmLabel={t('common.save')}
          accent={c.owed}
          onConfirm={(v) => {
            updateTrip({ ...trip, cashStart: v });
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </View>
  );
}
