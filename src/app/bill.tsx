import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, PressableScale, T, type IconName } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { formatMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { plainAmount, toMinor } from '@/lib/money';
import { monthKey, nextDueMonth, shiftMonth } from '@/lib/wallet';
import { CATEGORY_META, type Category } from '@/lib/walletTypes';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

const BILL_CATS: Category[] = ['bills', 'phone', 'home', 'transport', 'health', 'family', 'fun', 'other'];
const PRESETS: { key: 'bills.presetRent' | 'bills.presetPower' | 'bills.presetWater' | 'bills.presetInternet' | 'bills.presetPhone'; cat: Category; day: number }[] = [
  { key: 'bills.presetRent', cat: 'home', day: 1 },
  { key: 'bills.presetPower', cat: 'bills', day: 10 },
  { key: 'bills.presetWater', cat: 'bills', day: 10 },
  { key: 'bills.presetInternet', cat: 'bills', day: 5 },
  { key: 'bills.presetPhone', cat: 'phone', day: 1 },
];

export default function BillForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useMoney((s) => s.bills.find((b) => b.id === id));
  const { saveBill, removeBill } = useMoney.getState();

  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing?.amount ? plainAmount(existing.amount) : '');
  const [day, setDay] = useState(existing?.dueDay ?? 1);
  const [category, setCategory] = useState<Category>(existing?.category ?? 'bills');
  const [active, setActive] = useState(existing?.active ?? true);
  const [thisMonth] = useState(() => monthKey(Date.now()));
  const [every, setEvery] = useState(existing?.everyMonths ?? 1);
  // Which upcoming month is the next due one (only matters when every > 1)
  const [nextOffset, setNextOffset] = useState(() => {
    if (!existing || (existing.everyMonths ?? 1) <= 1) return 0;
    const next = nextDueMonth(existing.everyMonths, existing.anchorMonth, thisMonth);
    const [y1, m1] = thisMonth.split('-').map(Number);
    const [y2, m2] = next.split('-').map(Number);
    return (y2 - y1) * 12 + (m2 - m1);
  });

  const save = () => {
    if (!name.trim()) return;
    saveBill({
      id: existing?.id,
      createdAt: existing?.createdAt,
      name: name.trim(),
      amount: toMinor(evaluateLive(amount) ?? 0),
      dueDay: day,
      category,
      active,
      everyMonths: every,
      anchorMonth: every > 1 ? shiftMonth(thisMonth, Math.min(nextOffset, every - 1)) : null,
    });
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('bills.deleteTitle', { name: existing?.name ?? '' }), t('bills.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeBill(existing!.id);
          router.back();
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('bills.edit') : t('bills.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        {!existing && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {PRESETS.map((p) => (
              <Chip
                key={p.key}
                label={t(p.key)}
                onPress={() => {
                  setName(t(p.key));
                  setCategory(p.cat);
                  setDay(p.day);
                }}
              />
            ))}
          </View>
        )}
        <T v="label" muted style={{ marginBottom: 8 }}>
          {t('common.name')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('bills.namePlaceholder')} placeholderTextColor={c.textFaint} style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('bills.usualAmount')}
        </T>
        <TextInput value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />
        <T v="caption" faint style={{ marginTop: 6 }}>
          {t('bills.usualHint')}
        </T>

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('bills.dueDay')}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <PressableScale onPress={() => setDay((d) => Math.max(1, d - 1))} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="remove" size={22} color={c.text} />
          </PressableScale>
          <T v="display" style={{ fontSize: 30, minWidth: 50, textAlign: 'center' }}>
            {day}
          </T>
          <PressableScale onPress={() => setDay((d) => Math.min(28, d + 1))} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={22} color={c.text} />
          </PressableScale>
          <T v="caption" muted style={{ flex: 1 }}>
            {t('bills.ofMonth')}
          </T>
        </View>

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
              {t('repeat.nextIn')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Array.from({ length: Math.min(every, 4) }, (_, k) => (
                <Chip key={k} label={formatMonth(shiftMonth(thisMonth, k))} active={Math.min(nextOffset, every - 1) === k} onPress={() => setNextOffset(k)} />
              ))}
            </View>
          </>
        )}

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('wallet.category')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {BILL_CATS.map((k) => (
            <PressableScale
              key={k}
              onPress={() => setCategory(k)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 36, borderRadius: radius.pill, backgroundColor: category === k ? CATEGORY_META[k].color : c.surface }}
            >
              <Ionicons name={CATEGORY_META[k].icon as IconName} size={15} color={category === k ? '#fff' : CATEGORY_META[k].color} />
              <T v="caption" color={category === k ? '#fff' : c.text} style={{ marginStart: 6, fontWeight: '600' }}>
                {t(`cat.${k}`)}
              </T>
            </PressableScale>
          ))}
        </View>

        {existing && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
            <View style={{ flex: 1 }}>
              <T v="label">{t('bills.active')}</T>
              <T v="caption" muted>
                {t('bills.activeSub')}
              </T>
            </View>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
          </View>
        )}
        {existing && <Button title={t('common.delete')} icon="trash-outline" kind="danger" onPress={del} style={{ marginTop: 24 }} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('common.save')} icon="checkmark" onPress={save} disabled={!name.trim()} />
      </View>
    </View>
  );
}
