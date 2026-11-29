import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountKeypad } from '@/components/AmountKeypad';
import { Avatar } from '@/components/Avatar';
import { Button, Chip, IconButton, PressableScale, Segmented, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { firstName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { DAY } from '@/lib/ledger';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import { requestNotificationPermission } from '@/lib/notifications';
import { equalSplit, ME, planSplit } from '@/lib/split';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

const DUE: { label: 'due.none' | 'due.week' | 'due.twoWeeks' | 'due.month'; days: number | null }[] = [
  { label: 'due.none', days: null },
  { label: 'due.week', days: 7 },
  { label: 'due.twoWeeks', days: 14 },
  { label: 'due.month', days: 30 },
];

export default function GroupSplit() {
  const params = useLocalSearchParams<{ expr?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { summaries } = useSnapshot();
  const { addLoans, addPerson } = useLedger.getState();

  const [step, setStep] = useState<'amount' | 'details'>(params.expr ? 'details' : 'amount');
  const [expr, setExpr] = useState(params.expr ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const [includeMe, setIncludeMe] = useState(true);
  const [payer, setPayer] = useState<string>(ME);
  const [mode, setMode] = useState<'equal' | 'custom'>('equal');
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [dueDays, setDueDays] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [now] = useState(() => Date.now());

  const total = toMinor(evaluateLive(expr) ?? 0);
  const people = useMemo(() => new Map(summaries.map((s) => [s.person.id, s.person])), [summaries]);
  const shareIds = useMemo(() => (includeMe ? [ME, ...selected] : selected), [includeMe, selected]);
  const equal = useMemo(() => equalSplit(total, shareIds), [total, shareIds]);

  const shares = useMemo(() => {
    if (mode === 'equal') return equal;
    return new Map(shareIds.map((id) => [id, toMinor(evaluateLive(custom[id] ?? '') ?? 0)]));
  }, [mode, equal, shareIds, custom]);

  const assigned = [...shares.values()].reduce((a, b) => a + b, 0);
  const diff = total - assigned;
  const loans = planSplit({ total, participants: selected, includeMe, payer, shares });
  const payerName = payer === ME ? t('split.you') : firstName(people.get(payer)?.name ?? '');

  const problem =
    total <= 0
      ? t('split.enterAmount')
      : selected.length === 0
        ? t('split.pickOne')
        : payer !== ME && !includeMe
          ? t('split.includeYourself', { name: payerName })
          : mode === 'custom' && diff !== 0
            ? diff > 0
              ? t('split.toAssign', { amount: formatMoney(diff, currency) })
              : t('split.over', { amount: formatMoney(-diff, currency) })
            : loans.length === 0
              ? t('split.nothing')
              : null;

  const toggle = (id: string) => {
    haptic.tap();
    setSelected((s) => {
      if (s.includes(id)) {
        if (payer === id) setPayer(ME);
        return s.filter((x) => x !== id);
      }
      return [...s, id];
    });
  };

  const fillCustomFromEqual = () => {
    const next: Record<string, string> = {};
    for (const [id, v] of equal) next[id] = plainAmount(v);
    setCustom(next);
  };

  const save = () => {
    if (problem) return;
    const n = shareIds.length;
    const label = (note.trim() || t('split.groupExpense')) + ` · ${t('split.splitWays', { amount: formatMoney(total, currency), n })}`;
    addLoans(loans.map((l) => ({ ...l, note: label, date: now, dueDate: dueDays === null ? null : now + dueDays * DAY })));
    if (dueDays !== null && useLedger.getState().settings.notifications) requestNotificationPermission().catch(() => {});
    haptic.success();
    router.back();
  };

  const candidates = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = summaries.filter((s) => !n || s.person.name.toLowerCase().includes(n));
    return n ? list : list.slice(0, 12);
  }, [summaries, q]);
  const exact = summaries.some((s) => s.person.name.toLowerCase() === q.trim().toLowerCase());

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon={step === 'amount' ? 'close' : 'arrow-back'} label={t('common.back')} onPress={() => (step === 'amount' ? router.back() : setStep('amount'))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="label">{t('split.title')}</T>
        </View>
        <View style={{ width: 42 }} />
      </View>

      {step === 'amount' ? (
        <Animated.View key="amount" entering={FadeIn.duration(200)} style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'flex-end', paddingBottom: insets.bottom + 14 }}>
          <T muted style={{ textAlign: 'center' }}>
            {t('split.totalOfBill')}
          </T>
          <AmountKeypad value={expr} onChange={setExpr} currency={currency} />
          <Button title={t('split.choosePeople')} icon="people" onPress={() => total > 0 && setStep('details')} disabled={total <= 0} style={{ marginTop: 14 }} />
        </Animated.View>
      ) : (
        <Animated.View key="details" entering={FadeInRight.duration(220)} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            <PressableScale onPress={() => setStep('amount')} style={{ marginTop: 14, padding: 16, borderRadius: radius.lg, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T v="caption" muted>
                  {t('common.total')}
                </T>
                <T v="money" style={{ fontSize: 26 }}>
                  {formatMoney(total, currency)}
                </T>
              </View>
              <Ionicons name="create-outline" size={20} color={c.textFaint} />
            </PressableScale>

            {/* Participants */}
            <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>
              {t('split.with')}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 44 }}>
              <Ionicons name="search" size={17} color={c.textFaint} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={t('add.searchOrNew')}
                placeholderTextColor={c.textFaint}
                style={{ flex: 1, marginLeft: 8, color: c.text, fontSize: 15 }}
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (q.trim() && !exact) {
                    const p = addPerson({ name: q });
                    setSelected((s) => [...s, p.id]);
                    setQ('');
                  }
                }}
              />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {q.trim() && !exact && (
                <Chip
                  label={t('split.addName', { name: q.trim() })}
                  icon="person-add"
                  onPress={() => {
                    const p = addPerson({ name: q });
                    setSelected((s) => [...s, p.id]);
                    setQ('');
                  }}
                />
              )}
              {selected
                .filter((id) => !candidates.some((s) => s.person.id === id))
                .map((id) => (
                  <Chip key={id} label={people.get(id)?.name ?? '?'} active icon="checkmark" onPress={() => toggle(id)} />
                ))}
              {candidates.map((s) => (
                <Chip key={s.person.id} label={s.person.name} active={selected.includes(s.person.id)} icon={selected.includes(s.person.id) ? 'checkmark' : undefined} onPress={() => toggle(s.person.id)} />
              ))}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
              <View style={{ flex: 1 }}>
                <T v="label">{t('split.includeMe')}</T>
                <T v="caption" muted>
                  {includeMe ? t('split.includeMeOn') : t('split.includeMeOff')}
                </T>
              </View>
              <Switch value={includeMe} onValueChange={setIncludeMe} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
            </View>

            {/* Payer */}
            {selected.length > 0 && (
              <>
                <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>
                  {t('split.whoPaid')}
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Chip label={t('split.me')} active={payer === ME} color={c.owed} onPress={() => setPayer(ME)} />
                  {selected.map((id) => (
                    <Chip key={id} label={people.get(id)?.name.split(' ')[0] ?? '?'} active={payer === id} color={c.owe} onPress={() => setPayer(id)} />
                  ))}
                </View>
              </>
            )}

            {/* Shares */}
            {shareIds.length > 0 && (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 8 }}>
                  <T v="label" muted>
                    {t('split.shares')}
                  </T>
                  <View style={{ width: 190 }}>
                    <Segmented
                      value={mode}
                      onChange={(m) => {
                        if (m === 'custom' && Object.keys(custom).length === 0) fillCustomFromEqual();
                        setMode(m);
                      }}
                      options={[
                        { value: 'equal', label: t('split.equal') },
                        { value: 'custom', label: t('split.custom') },
                      ]}
                    />
                  </View>
                </View>
                <View style={{ backgroundColor: c.surface, borderRadius: radius.lg }}>
                  {shareIds.map((id, i) => {
                    const amount = shares.get(id) ?? 0;
                    const owesMe = payer === ME && id !== ME;
                    const iOwe = payer !== ME && id === ME;
                    return (
                      <Animated.View key={id} layout={LinearTransition} style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}>
                        {id === ME ? (
                          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="person" size={17} color={c.primary} />
                          </View>
                        ) : (
                          <Avatar person={people.get(id)!} size={36} />
                        )}
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <T v="label">{id === ME ? t('split.you') : people.get(id)?.name ?? '?'}</T>
                          <T v="caption" color={owesMe ? c.owed : iOwe ? c.owe : c.textFaint}>
                            {owesMe ? t('people.owesYou') : iOwe ? t('split.youOweX', { name: payerName }) : id === payer ? t('split.paidBill') : id === ME ? t('split.yourShare') : t('split.owesX', { name: payerName })}
                          </T>
                        </View>
                        {mode === 'equal' ? (
                          <T v="money">{formatMoney(amount, currency)}</T>
                        ) : (
                          <TextInput
                            value={custom[id] ?? ''}
                            onChangeText={(v) => setCustom((s) => ({ ...s, [id]: v.replace(',', '.') }))}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={c.textFaint}
                            style={{ width: 110, height: 42, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, color: c.text, textAlign: 'right', paddingHorizontal: 10, fontSize: 16, fontWeight: '700' }}
                          />
                        )}
                      </Animated.View>
                    );
                  })}
                </View>
                {mode === 'custom' && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                    <T v="caption" color={diff === 0 ? c.owed : c.amber} style={{ fontWeight: '600' }}>
                      {diff === 0 ? '✓ ' + t('split.addsUp') : diff > 0 ? t('split.toAssign', { amount: formatMoney(diff, currency) }) : t('split.over', { amount: formatMoney(-diff, currency) })}
                    </T>
                    <PressableScale onPress={fillCustomFromEqual}>
                      <T v="caption" color={c.primary} style={{ fontWeight: '700' }}>
                        {t('split.resetEqual')}
                      </T>
                    </PressableScale>
                  </View>
                )}
                {payer !== ME && selected.length > 1 && (
                  <T v="caption" faint style={{ marginTop: 8 }}>
                    {t('split.onlyMine', { name: payerName })}
                  </T>
                )}
              </>
            )}

            <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>
              {t('split.whatFor')}
            </T>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t('split.whatForPlaceholder')}
              placeholderTextColor={c.textFaint}
              style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 15 }}
              maxLength={80}
            />
            <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>
              {t('split.due')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DUE.map((d) => (
                <Chip key={d.label} label={t(d.label)} active={dueDays === d.days} onPress={() => setDueDays(d.days)} />
              ))}
            </View>
          </ScrollView>

          <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: insets.bottom + 14 }}>
            {problem ? (
              <T v="caption" color={c.amber} style={{ textAlign: 'center', marginBottom: 8 }}>
                {problem}
              </T>
            ) : (
              <T v="caption" muted style={{ textAlign: 'center', marginBottom: 8 }}>
                {payer === ME
                  ? t('split.summaryMe', { n: loans.length, amount: formatMoney(loans.reduce((a, l) => a + l.amount, 0), currency) })
                  : t('split.summaryThem', { name: payerName, amount: formatMoney(loans[0]?.amount ?? 0, currency) })}
              </T>
            )}
            <Button title={t('split.save')} icon="checkmark" color={payer === ME ? c.owed : c.owe} onPress={save} disabled={!!problem} />
          </View>
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}
