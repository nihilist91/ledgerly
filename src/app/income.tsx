import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, PressableScale, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { formatMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { plainAmount, toMinor } from '@/lib/money';
import { monthDiff, monthKey, nextDueMonth, shiftMonth } from '@/lib/wallet';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function IncomeForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useMoney((s) => s.incomes.find((i) => i.id === id));
  const { saveIncome, removeIncome } = useMoney.getState();

  const [thisMonth] = useState(() => monthKey(Date.now()));
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? plainAmount(existing.amount) : '');
  const [every, setEvery] = useState(existing?.everyMonths ?? 1);
  const [day, setDay] = useState(existing?.day ?? 28);
  const [active, setActive] = useState(existing?.active ?? true);
  const [nextOffset, setNextOffset] = useState(() =>
    existing && existing.everyMonths > 1 ? monthDiff(thisMonth, nextDueMonth(existing.everyMonths, existing.anchorMonth, thisMonth)) : 0,
  );
  const amountMinor = toMinor(evaluateLive(amount) ?? 0);

  const save = () => {
    if (!name.trim() || amountMinor <= 0) return;
    saveIncome({
      id: existing?.id,
      createdAt: existing?.createdAt,
      name: name.trim(),
      amount: amountMinor,
      everyMonths: every,
      day,
      anchorMonth: every > 1 ? shiftMonth(thisMonth, Math.min(nextOffset, every - 1)) : null,
      active,
    });
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('income.deleteTitle', { name: existing?.name ?? '' }), t('income.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeIncome(existing!.id);
          router.back();
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };
  const stepBtn = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('income.edit') : t('income.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        {!existing && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            <Chip
              label={t('income.presetSalary')}
              onPress={() => {
                setName(t('income.presetSalary'));
                setEvery(1);
              }}
            />
            <Chip
              label={t('income.presetPrime')}
              onPress={() => {
                setName(t('income.presetPrime'));
                setEvery(2);
              }}
            />
          </View>
        )}
        <T v="label" muted style={{ marginBottom: 8 }}>
          {t('common.name')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('income.presetSalary')} placeholderTextColor={c.textFaint} style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('income.usualAmount')}
        </T>
        <TextInput value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('repeat.title')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[1, 2, 3, 6, 12].map((n) => (
            <Chip key={n} label={n === 1 ? t('repeat.monthly') : t('repeat.everyN', { n })} active={every === n} onPress={() => setEvery(n)} />
          ))}
        </View>
        {every > 1 && (
          <>
            <T v="caption" muted style={{ marginTop: 12, marginBottom: 8 }}>
              {t('income.nextArrives')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Array.from({ length: Math.min(every, 4) }, (_, k) => (
                <Chip key={k} label={formatMonth(shiftMonth(thisMonth, k))} active={Math.min(nextOffset, every - 1) === k} onPress={() => setNextOffset(k)} />
              ))}
            </View>
          </>
        )}

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('income.day')}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <PressableScale onPress={() => setDay((d) => Math.max(1, d - 1))} style={stepBtn}>
            <Ionicons name="remove" size={22} color={c.text} />
          </PressableScale>
          <T v="display" style={{ fontSize: 30, minWidth: 50, textAlign: 'center' }}>
            {day}
          </T>
          <PressableScale onPress={() => setDay((d) => Math.min(31, d + 1))} style={stepBtn}>
            <Ionicons name="add" size={22} color={c.text} />
          </PressableScale>
          <T v="caption" muted style={{ flex: 1 }}>
            {t('bills.ofMonth')}
          </T>
        </View>

        {existing && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
            <View style={{ flex: 1 }}>
              <T v="label">{t('bills.active')}</T>
              <T v="caption" muted>
                {t('income.activeSub')}
              </T>
            </View>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
          </View>
        )}
        {existing && <Button title={t('common.delete')} icon="trash-outline" kind="danger" onPress={del} style={{ marginTop: 24 }} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('common.save')} icon="checkmark" color={c.owed} onPress={save} disabled={!name.trim() || amountMinor <= 0} />
      </View>
    </View>
  );
}
