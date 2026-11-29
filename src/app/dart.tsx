import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, PressableScale, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { pickDate } from '@/lib/datePicker';
import { formatDate, formatMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import { addMonths, dartStatus, monthKey } from '@/lib/wallet';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

function Stepper({ value, onChange, min, max }: { value: number; onChange: (v: number) => void; min: number; max: number }) {
  const c = useTheme();
  const btn = { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <PressableScale onPress={() => onChange(Math.max(min, value - 1))} style={btn}>
        <Ionicons name="remove" size={22} color={c.text} />
      </PressableScale>
      <T v="display" style={{ fontSize: 28, minWidth: 44, textAlign: 'center' }}>
        {value}
      </T>
      <PressableScale onPress={() => onChange(Math.min(max, value + 1))} style={btn}>
        <Ionicons name="add" size={22} color={c.text} />
      </PressableScale>
    </View>
  );
}

export default function DartForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const existing = useMoney((s) => s.darts.find((d) => d.id === id));
  const expenses = useMoney((s) => s.expenses);
  const { saveDart, removeDart } = useMoney.getState();
  const st = existing ? dartStatus(existing, expenses) : null;

  const [today] = useState(() => Date.now());
  const [name, setName] = useState(existing?.name ?? t('dart.defaultName'));
  const [contribution, setContribution] = useState(existing ? plainAmount(existing.contribution) : '');
  const [every, setEvery] = useState(existing?.everyMonths ?? 1);
  const [members, setMembers] = useState(existing?.members ?? 10);
  const [payout, setPayout] = useState(existing ? plainAmount(existing.payout) : '');
  const [received, setReceived] = useState(existing?.received ?? false);
  const [payoutDate, setPayoutDate] = useState<number | null>(existing?.payoutDate ?? null);
  // While editing, "next payment" and "payments left" describe the situation now (after any logged payments).
  const [nextDue, setNextDue] = useState<number>(st?.nextDue ?? existing?.firstDue ?? today + 7 * DAY);
  const [left, setLeft] = useState(st ? Math.max(st.left, 1) : 1);

  const contributionMinor = toMinor(evaluateLive(contribution) ?? 0);
  const payoutMinor = toMinor(evaluateLive(payout) ?? 0) || contributionMinor * Math.max(0, members - 1);
  const endDate = addMonths(nextDue, (left - 1) * every);

  const save = () => {
    if (!name.trim() || contributionMinor <= 0) return;
    // Re-base: payments already logged stay counted, so firstDue/paymentsAtSetup are shifted back by them.
    const paid = st?.paidCount ?? 0;
    saveDart({
      id: existing?.id,
      createdAt: existing?.createdAt,
      name: name.trim(),
      contribution: contributionMinor,
      everyMonths: every,
      members,
      payout: payoutMinor,
      received,
      payoutDate,
      firstDue: addMonths(nextDue, -paid * every),
      paymentsAtSetup: left + paid,
      active: true,
    });
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('dart.deleteTitle', { name: existing?.name ?? '' }), t('dart.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeDart(existing!.id);
          router.back();
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };
  const label = (k: Parameters<typeof t>[0]) => (
    <T v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
      {t(k)}
    </T>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('dart.edit') : t('dart.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
          <T v="caption" color={c.primary}>
            {t('dart.explain')}
          </T>
        </View>

        {label('common.name')}
        <TextInput value={name} onChangeText={setName} style={input} />

        {label('dart.contribution')}
        <TextInput value={contribution} onChangeText={setContribution} placeholder="5000" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />

        {label('repeat.title')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[1, 2, 3].map((n) => (
            <Chip key={n} label={n === 1 ? t('repeat.monthly') : t('repeat.everyN', { n })} active={every === n} onPress={() => setEvery(n)} />
          ))}
        </View>

        {label('dart.members')}
        <Stepper value={members} onChange={setMembers} min={2} max={40} />

        {label('dart.payout')}
        <TextInput
          value={payout}
          onChangeText={setPayout}
          placeholder={contributionMinor ? plainAmount(contributionMinor * Math.max(0, members - 1)) : '45000'}
          placeholderTextColor={c.textFaint}
          keyboardType="decimal-pad"
          style={input}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
          <View style={{ flex: 1, paddingEnd: 10 }}>
            <T v="label">{t('dart.received')}</T>
            <T v="caption" muted>
              {received ? t('dart.receivedOn') : t('dart.receivedOff')}
            </T>
          </View>
          <Switch value={received} onValueChange={setReceived} trackColor={{ true: c.owed, false: c.surfaceAlt }} thumbColor="#fff" />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <Chip
            icon="calendar-outline"
            label={payoutDate ? `${received ? t('dart.gotIt') : t('dart.myTurn')}: ${formatMonth(monthKey(payoutDate))}` : received ? t('dart.whenGot') : t('dart.whenTurn')}
            active={!!payoutDate}
            color={c.owed}
            onPress={async () => {
              const d = await pickDate(payoutDate ?? today);
              if (d) setPayoutDate(d);
            }}
          />
        </View>

        {label('dart.nextPayment')}
        <Chip
          icon="calendar-outline"
          label={formatDate(nextDue, true)}
          active
          onPress={async () => {
            const d = await pickDate(nextDue);
            if (d) setNextDue(d);
          }}
        />

        {label('dart.paymentsLeft')}
        <Stepper value={left} onChange={setLeft} min={1} max={Math.max(1, members - 1)} />
        <T v="caption" muted style={{ marginTop: 8 }}>
          {t('dart.summary', { n: left, amount: formatMoney(left * contributionMinor, currency), end: formatMonth(monthKey(endDate)) })}
        </T>

        {existing && <Button title={t('common.delete')} icon="trash-outline" kind="danger" onPress={del} style={{ marginTop: 24 }} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('common.save')} icon="checkmark" onPress={save} disabled={!name.trim() || contributionMinor <= 0} />
      </View>
    </View>
  );
}
