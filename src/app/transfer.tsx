import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountPicker } from '@/components/AccountPicker';
import { AmountKeypad } from '@/components/AmountKeypad';
import { Button, Chip, IconButton, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { haptic } from '@/lib/haptics';
import { formatMoney, toMinor } from '@/lib/money';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

/** Move money between accounts: ATM withdrawal (bank → cash), bank → bank, deposit (cash → bank)… */
export default function Transfer() {
  const params = useLocalSearchParams<{ from?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const accounts = useMoney((s) => s.accounts).filter((a) => !a.archived);
  const transfer = useMoney((s) => s.transfer);
  const defaultAccount = useDefaultAccountId();
  const cashId = accounts.find((a) => a.kind === 'cash')?.id ?? null;

  const [from, setFrom] = useState<string | null>(params.from ?? defaultAccount);
  const [to, setTo] = useState<string | null>(() => {
    const start = params.from ?? defaultAccount;
    return cashId && cashId !== start ? cashId : (accounts.find((a) => a.id !== start)?.id ?? null);
  });
  const [expr, setExpr] = useState('');
  const [note, setNote] = useState('');
  const amount = toMinor(evaluateLive(expr) ?? 0);
  const ok = !!from && !!to && from !== to && amount > 0;
  const fromName = accounts.find((a) => a.id === from)?.name ?? '?';
  const toName = accounts.find((a) => a.id === to)?.name ?? '?';

  const save = () => {
    if (!ok) return;
    transfer(from!, to!, amount, note);
    haptic.success();
    router.back();
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
    haptic.tap();
  };

  const quick = [t('accounts.noteAtm'), t('accounts.noteSavings'), t('dart.title'), t('accounts.noteFamily')];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="close" label={t('common.back')} onPress={() => router.back()} />
        <T v="label" style={{ flex: 1, textAlign: 'center' }}>
          {t('accounts.transfer')}
        </T>
        <View style={{ width: 42 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
        {accounts.length < 2 ? (
          <T muted style={{ textAlign: 'center', marginTop: 30 }}>
            {t('accounts.needTwo')}
          </T>
        ) : (
          <>
            <AccountPicker value={from} onChange={setFrom} label={t('accounts.from')} allowNone={false} />
            <View style={{ alignItems: 'center', marginTop: 10 }}>
              <IconButton icon="swap-vertical" label="⇅" onPress={swap} />
            </View>
            <AccountPicker value={to} onChange={setTo} label={t('accounts.to')} allowNone={false} exclude={from} />
            <AmountKeypad value={expr} onChange={setExpr} currency={currency} compact />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {quick.map((q) => (
                <Chip key={q} label={q} active={note === q} onPress={() => setNote(note === q ? '' : q)} />
              ))}
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t('accounts.notePlaceholder')}
              placeholderTextColor={c.textFaint}
              style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 15, marginTop: 10, textAlign: isRTL() ? 'right' : 'left' }}
            />
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14, paddingTop: 6 }}>
        {ok && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <T v="caption" muted>
              {fromName}
            </T>
            <Ionicons name={isRTL() ? 'arrow-back' : 'arrow-forward'} size={14} color={c.textMuted} style={{ marginHorizontal: 6 }} />
            <T v="caption" muted>
              {toName} · {formatMoney(amount, currency)}
            </T>
          </View>
        )}
        <Button title={t('accounts.transfer')} icon="swap-horizontal" onPress={save} disabled={!ok} />
      </View>
    </KeyboardAvoidingView>
  );
}
