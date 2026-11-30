import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountKeypad } from '@/components/AmountKeypad';
import { Button, Chip, IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { pickDate } from '@/lib/datePicker';
import { formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import { budgetWarning } from '@/lib/budgetAlert';
import { CATEGORIES, CATEGORY_META, type Category } from '@/lib/walletTypes';
import { AccountPicker } from '@/components/AccountPicker';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function ExpenseScreen() {
  const params = useLocalSearchParams<{ id?: string; category?: Category }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const expenses = useMoney((s) => s.expenses);
  const { addExpense, updateExpense, removeExpense } = useMoney.getState();
  const editing = params.id ? expenses.find((e) => e.id === params.id) : undefined;

  const [today] = useState(() => Date.now());
  const [expr, setExpr] = useState(editing ? plainAmount(editing.amount) : '');
  const [category, setCategory] = useState<Category>(editing?.category ?? params.category ?? 'food');
  const [name, setName] = useState(editing?.name ?? '');
  const [date, setDate] = useState(editing?.date ?? today);
  const defaultAccount = useDefaultAccountId();
  const [accountId, setAccountId] = useState<string | null>(editing ? (editing.accountId ?? null) : defaultAccount);
  const amount = toMinor(evaluateLive(expr) ?? 0);
  const sameDay = (a: number, b: number) => formatDate(a, true) === formatDate(b, true);

  const save = () => {
    if (amount <= 0) return;
    const label = name.trim() || t(`cat.${category}`);
    if (editing) {
      updateExpense({ ...editing, amount, category, name: label, date, accountId });
    } else {
      const crossed = addExpense({ name: label, amount, category, date, accountId });
      budgetWarning(crossed, t, currency);
    }
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('expense.delete'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          if (editing) removeExpense(editing.id);
          router.back();
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="close" label={t('common.back')} onPress={() => router.back()} />
        <T v="label" style={{ flex: 1, textAlign: 'center' }}>
          {editing ? t('expense.edit') : t('expense.new')}
        </T>
        {editing ? <IconButton icon="trash-outline" label={t('common.delete')} color={c.danger} onPress={del} /> : <View style={{ width: 42 }} />}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        <AmountKeypad value={expr} onChange={setExpr} currency={currency} accent={CATEGORY_META[category].color} compact />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          {CATEGORIES.map((k) => {
            const active = category === k;
            const meta = CATEGORY_META[k];
            return (
              <PressableScale
                key={k}
                onPress={() => setCategory(k)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  height: 36,
                  borderRadius: radius.pill,
                  backgroundColor: active ? meta.color : c.surface,
                }}
              >
                <Ionicons name={meta.icon as IconName} size={15} color={active ? '#fff' : meta.color} />
                <T v="caption" color={active ? '#fff' : c.text} style={{ marginStart: 6, fontWeight: '600' }}>
                  {t(`cat.${k}`)}
                </T>
              </PressableScale>
            );
          })}
        </View>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('expense.whatPlaceholder')}
          placeholderTextColor={c.textFaint}
          style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 15, marginTop: 14, textAlign: isRTL() ? 'right' : 'left' }}
          maxLength={60}
        />

        <AccountPicker value={accountId} onChange={setAccountId} label={t('accounts.paidFrom')} />

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <Chip label={t('date.today')} active={sameDay(date, today)} onPress={() => setDate(today)} />
          <Chip label={t('date.yesterday')} active={sameDay(date, today - DAY)} onPress={() => setDate(today - DAY)} />
          <Chip
            label={!sameDay(date, today) && !sameDay(date, today - DAY) ? formatDate(date) : t('common.other')}
            icon="calendar-outline"
            active={!sameDay(date, today) && !sameDay(date, today - DAY)}
            onPress={async () => {
              const d = await pickDate(date, { maximumDate: new Date(today) });
              if (d) setDate(d);
            }}
          />
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14, paddingTop: 6 }}>
        <Button title={`${t('common.save')} · ${formatMoney(amount, currency)}`} icon="checkmark" color={CATEGORY_META[category].color} onPress={save} disabled={amount <= 0} />
      </View>
    </KeyboardAvoidingView>
  );
}
