import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountKeypad } from '@/components/AmountKeypad';
import { Avatar } from '@/components/Avatar';
import { Button, Segmented, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { firstName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import type { Direction } from '@/lib/types';
import { AccountPicker } from '@/components/AccountPicker';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

export default function Settle() {
  const params = useLocalSearchParams<{ loanId?: string; personId?: string; direction?: Direction }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { repayLoan, repayPerson } = useLedger.getState();
  const { loans, summaries } = useSnapshot();

  const loan = params.loanId ? loans.get(params.loanId) : undefined;
  const personId = loan?.personId ?? params.personId;
  const summary = summaries.find((s) => s.person.id === personId);
  const [direction, setDirection] = useState<Direction>(loan?.direction ?? params.direction ?? 'lent');

  const outstanding = useMemo(() => {
    if (loan) return loan.remaining;
    if (!summary) return 0;
    return direction === 'lent' ? summary.owedToMe : summary.iOwe;
  }, [loan, summary, direction]);

  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [expr, setExpr] = useState('');
  const [note, setNote] = useState('');
  const defaultAccount = useDefaultAccountId();
  const [accountId, setAccountId] = useState<string | null>(defaultAccount);

  if (!summary) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <T muted>{t('settle.nothing')}</T>
      </View>
    );
  }

  const partial = Math.min(toMinor(evaluateLive(expr) ?? 0), outstanding);
  const amount = mode === 'full' ? outstanding : partial;
  const first = firstName(summary.person.name);
  const mine = direction === 'lent';
  const accent = mine ? c.owed : c.owe;
  const both = !loan && summary.owedToMe > 0 && summary.iOwe > 0;

  const confirm = () => {
    if (amount <= 0) return;
    if (loan) repayLoan(loan.id, amount, note, accountId);
    else repayPerson(summary.person.id, direction, amount, note, accountId);
    haptic.success();
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: mine ? t('recent.theyPaid', { name: first }) : t('recent.youPaid', { name: first }) }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.lg, padding: 14 }}>
          <Avatar person={summary.person} size={44} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <T v="label">{summary.person.name}</T>
            <T v="caption" muted>
              {loan ? (loan.note ? `“${loan.note}” · ` : '') + formatMoney(loan.amount, currency) : mine ? t('settle.acrossOwed') : t('settle.acrossOwe')}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="caption" muted>
              {t('settle.outstanding')}
            </T>
            <T v="money" color={accent}>
              {formatMoney(outstanding, currency)}
            </T>
          </View>
        </View>

        {both && (
          <View style={{ marginTop: 14 }}>
            <Segmented<Direction>
              value={direction}
              onChange={setDirection}
              options={[
                { value: 'lent', label: t('settle.paidMe', { name: first }) },
                { value: 'borrowed', label: t('settle.iPaid', { name: first }) },
              ]}
            />
          </View>
        )}

        <View style={{ marginTop: 14 }}>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              if (m === 'partial' && !expr) setExpr('');
            }}
            options={[
              { value: 'full', label: t('settle.full') },
              { value: 'partial', label: t('settle.partial') },
            ]}
          />
        </View>

        {mode === 'full' ? (
          <View style={{ alignItems: 'center', paddingVertical: 34 }}>
            <T v="display" color={accent}>
              {formatMoney(outstanding, currency)}
            </T>
            <T muted style={{ marginTop: 6 }}>
              {loan ? t('settle.loanCleared') : mine ? t('settle.allClearedThem', { name: first }) : t('settle.allClearedMe', { name: first })}
            </T>
          </View>
        ) : (
          <View style={{ marginTop: 6 }}>
            <AmountKeypad value={expr} onChange={setExpr} currency={currency} accent={accent} compact />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
              <T v="caption" muted>
                {partial >= outstanding && partial > 0 ? t('settle.coversAll') : t('settle.willRemain', { amount: formatMoney(Math.max(0, outstanding - partial), currency) })}
              </T>
              {toMinor(evaluateLive(expr) ?? 0) > outstanding && (
                <T v="caption" color={c.amber}>
                  {t('settle.capped', { amount: plainAmount(outstanding) })}
                </T>
              )}
            </View>
          </View>
        )}

        <AccountPicker value={accountId} onChange={setAccountId} label={mine ? t('accounts.receivedIn') : t('accounts.paidFrom')} />

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('settle.notePlaceholder')}
          placeholderTextColor={c.textFaint}
          style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 15, marginTop: 14 }}
        />
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('settle.confirm', { amount: formatMoney(amount, currency) })} icon="checkmark-done" color={accent} onPress={confirm} disabled={amount <= 0} />
      </View>
    </View>
  );
}
