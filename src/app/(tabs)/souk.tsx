import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, PressableScale, ProgressBar, SectionHeader, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { formatDate, formatTime, relativeDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { activeTrip, frequentItems, monthKey, normName, priceHistory, tripSpent } from '@/lib/wallet';
import { UNLOGGED } from '@/lib/walletTypes';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function Souk() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { shopping, trips, expenses } = useMoney();
  const { addItem, toggleItem, removeItem, clearDone } = useMoney.getState();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [now] = useState(() => Date.now());

  const trip = activeTrip(trips);
  const spentNow = trip ? tripSpent(expenses, trip.id) : 0;
  const pending = shopping.filter((i) => !i.done);
  const bought = shopping.filter((i) => i.done);

  const onList = useMemo(() => new Set(pending.map((i) => normName(i.name))), [pending]);
  const quick = useMemo(() => {
    const freq = frequentItems(expenses, onList, 10);
    const defaults = t('staples.list')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !onList.has(normName(s)) && !freq.some((f) => normName(f) === normName(s)));
    return [...freq, ...defaults].slice(0, 14);
  }, [expenses, onList, t]);

  const monthSouk = useMemo(() => {
    const key = monthKey(now);
    return expenses.filter((e) => e.tripId && monthKey(e.date) === key).reduce((s, e) => s + e.amount, 0);
  }, [expenses, now]);

  const pastTrips = trips.filter((x) => x.endedAt !== null).slice(0, 8);

  const add = () => {
    if (!name.trim()) return;
    addItem(name, qty);
    setName('');
    setQty('');
    haptic.light();
  };

  const lastPrice = (n: string) => priceHistory(expenses, n)[0];
  const align = isRTL() ? 'right' : 'left';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <T v="title">{t('souk.title')}</T>
          <T muted v="caption">
            {t('souk.thisMonth', { amount: formatMoney(monthSouk, currency) })}
          </T>
        </View>
      </View>

      {/* Trip banner */}
      <Animated.View entering={FadeInDown.duration(350)}>
        {trip ? (
          <PressableScale onPress={() => router.push('/trip')} style={{ marginTop: 16, borderRadius: radius.xl, padding: 18, backgroundColor: c.owedSoft }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.owed, marginEnd: 8 }} />
              <T v="label" color={c.owedStrong} style={{ flex: 1 }}>
                {t('souk.inProgress', { time: formatTime(trip.startedAt) })}
              </T>
              <Ionicons name={isRTL() ? 'chevron-back' : 'chevron-forward'} size={18} color={c.owedStrong} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: 12, gap: 16 }}>
              <View>
                <T v="caption" color={c.owedStrong}>
                  {t('trip.spent')}
                </T>
                <T v="money" color={c.owedStrong} style={{ fontSize: 22 }}>
                  {formatMoney(spentNow, currency)}
                </T>
              </View>
              {trip.cashStart !== null && (
                <View>
                  <T v="caption" color={c.owedStrong}>
                    {t('trip.left')}
                  </T>
                  <T v="money" color={trip.cashStart - spentNow < 0 ? c.owe : c.owedStrong} style={{ fontSize: 22 }}>
                    {formatMoney(trip.cashStart - spentNow, currency)}
                  </T>
                </View>
              )}
            </View>
            {trip.cashStart !== null && trip.cashStart > 0 && (
              <View style={{ marginTop: 12 }}>
                <ProgressBar value={spentNow / trip.cashStart} color={spentNow > trip.cashStart ? c.owe : c.owed} track={c.surface} />
              </View>
            )}
          </PressableScale>
        ) : (
          <Card style={{ marginTop: 16, borderRadius: radius.xl, padding: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: c.owedSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="basket" size={24} color={c.owed} />
              </View>
              <View style={{ flex: 1, marginStart: 12 }}>
                <T v="h2">{t('souk.goingTitle')}</T>
                <T v="caption" muted>
                  {t('souk.goingBody')}
                </T>
              </View>
            </View>
            <Button title={t('souk.start')} icon="play" color={c.owed} onPress={() => router.push({ pathname: '/trip', params: { start: '1' } })} style={{ marginTop: 14 }} />
          </Card>
        )}
      </Animated.View>

      {/* Shopping list */}
      <SectionHeader title={t('souk.list')} action={bought.length ? t('souk.clearBought') : undefined} onAction={clearDone} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('souk.addPlaceholder')}
          placeholderTextColor={c.textFaint}
          onSubmitEditing={add}
          returnKeyType="done"
          blurOnSubmit={false}
          style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 15, textAlign: align }}
        />
        <TextInput
          value={qty}
          onChangeText={setQty}
          placeholder={t('trip.qty')}
          placeholderTextColor={c.textFaint}
          onSubmitEditing={add}
          style={{ width: 78, backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 10, height: 48, color: c.text, fontSize: 15, textAlign: align }}
        />
        <PressableScale onPress={add} style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="add" size={24} color={c.onPrimary} />
        </PressableScale>
      </View>

      {quick.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }} keyboardShouldPersistTaps="handled">
          {quick.map((q) => (
            <Chip
              key={q}
              label={'+ ' + q}
              onPress={() => {
                addItem(q);
              }}
            />
          ))}
        </ScrollView>
      )}

      {shopping.length === 0 ? (
        <T muted style={{ textAlign: 'center', paddingVertical: 20 }}>
          {t('souk.emptyList')}
        </T>
      ) : (
        <Card padded={false} style={{ marginTop: 4 }}>
          {[...pending, ...bought].map((i, idx) => {
            const lp = lastPrice(i.name);
            return (
              <Animated.View key={i.id} layout={LinearTransition}>
                <PressableScale
                  onPress={() => {
                    haptic.tap();
                    toggleItem(i.id);
                  }}
                  onLongPress={() =>
                    Alert.alert(i.name, undefined, [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.delete'), style: 'destructive', onPress: () => removeItem(i.id) },
                    ])
                  }
                  style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: idx ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <Ionicons name={i.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={i.done ? c.owed : c.textFaint} />
                  <View style={{ flex: 1, marginStart: 12 }}>
                    <T v="label" style={{ textDecorationLine: i.done ? 'line-through' : 'none', opacity: i.done ? 0.55 : 1 }}>
                      {i.name}
                      {i.qty ? <T muted>{`  ·  ${i.qty}`}</T> : null}
                    </T>
                    {lp && !i.done && (
                      <T v="caption" faint>
                        {t('souk.lastPaid', { amount: formatMoney(lp.amount, currency), qty: lp.qty ?? '' })}
                      </T>
                    )}
                  </View>
                </PressableScale>
              </Animated.View>
            );
          })}
        </Card>
      )}
      {shopping.length > 0 && (
        <T v="caption" faint style={{ marginTop: 6 }}>
          {t('souk.listHint')}
        </T>
      )}

      {/* History */}
      {pastTrips.length > 0 && (
        <>
          <SectionHeader title={t('souk.history')} action={t('wallet.title')} onAction={() => router.push('/wallet')} />
          <Card padded={false}>
            {pastTrips.map((tr, idx) => {
              const items = expenses.filter((e) => e.tripId === tr.id);
              const unlogged = items.find((e) => e.name === UNLOGGED);
              const spent = items.reduce((s, e) => s + e.amount, 0);
              return (
                <PressableScale
                  key={tr.id}
                  onPress={() => router.push({ pathname: '/trip', params: { id: tr.id } })}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: idx ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.owedSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="basket-outline" size={19} color={c.owed} />
                  </View>
                  <View style={{ flex: 1, marginStart: 12 }}>
                    <T v="label">{relativeDay(tr.startedAt) === formatDate(tr.startedAt) ? formatDate(tr.startedAt) : relativeDay(tr.startedAt)}</T>
                    <T v="caption" muted>
                      {t('souk.nItems', { n: items.filter((e) => e.name !== UNLOGGED).length })}
                      {unlogged ? ` · ${t('souk.unloggedShort', { amount: formatMoney(unlogged.amount, currency) })}` : ''}
                    </T>
                  </View>
                  <T v="money">{formatMoney(spent, currency)}</T>
                </PressableScale>
              );
            })}
          </Card>
        </>
      )}
    </ScrollView>
  );
}
