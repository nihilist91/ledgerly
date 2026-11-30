import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountKeypad } from '@/components/AmountKeypad';
import { Avatar } from '@/components/Avatar';
import { Button, Chip, IconButton, PressableScale, T } from '@/components/ui';
import { evaluateLive } from '@/lib/calc';
import { pickDate } from '@/lib/datePicker';
import { requestNotificationPermission } from '@/lib/notifications';
import { useT } from '@/i18n/useT';
import { firstName, formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { buildLoans, DAY } from '@/lib/ledger';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import type { Direction } from '@/lib/types';
import { AccountPicker } from '@/components/AccountPicker';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

type Step = 'amount' | 'person' | 'details';

const DUE_PRESETS: { label: 'due.none' | 'due.week' | 'due.twoWeeks' | 'due.month'; days: number | null }[] = [
  { label: 'due.none', days: null },
  { label: 'due.week', days: 7 },
  { label: 'due.twoWeeks', days: 14 },
  { label: 'due.month', days: 30 },
];

export default function QuickAdd() {
  const params = useLocalSearchParams<{ personId?: string; editId?: string; direction?: Direction }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const entries = useLedger((s) => s.entries);
  const { addLoan, editLoan, removeEntry, addPerson } = useLedger.getState();
  const { summaries } = useSnapshot();

  const editing = useMemo(() => (params.editId ? buildLoans(entries).get(params.editId) : undefined), [params.editId, entries]);

  const [step, setStep] = useState<Step>(editing ? 'details' : 'amount');
  const [expr, setExpr] = useState(editing ? plainAmount(editing.amount) : '');
  const [personId, setPersonId] = useState<string | undefined>(editing?.personId ?? params.personId);
  const [direction, setDirection] = useState<Direction>(editing?.direction ?? params.direction ?? 'lent');
  const [note, setNote] = useState(editing?.note ?? '');
  const [today] = useState(() => Date.now());
  const [date, setDate] = useState<number>(() => editing?.date ?? today);
  const [due, setDue] = useState<number | null>(editing?.dueDate ?? null);
  const [q, setQ] = useState('');
  const defaultAccount = useDefaultAccountId();
  const [accountId, setAccountId] = useState<string | null>(editing ? (editing.accountId ?? null) : defaultAccount);

  const amount = toMinor(evaluateLive(expr) ?? 0);
  const person = summaries.find((s) => s.person.id === personId)?.person;
  const accent = direction === 'lent' ? c.owed : c.owe;

  const goNext = () => {
    if (amount <= 0) {
      haptic.warn();
      return;
    }
    haptic.light();
    setStep(personId ? 'details' : 'person');
  };

  const choosePerson = (id: string) => {
    haptic.tap();
    setPersonId(id);
    setStep('details');
  };

  const save = () => {
    if (amount <= 0 || !personId) return;
    if (editing) {
      if (amount < editing.paid) {
        Alert.alert(t('add.tooLow'), t('add.tooLowBody', { amount: formatMoney(editing.paid, currency) }));
        return;
      }
      editLoan(editing.id, { amount, personId, direction, note: note.trim() || null, date, dueDate: due, accountId });
    } else {
      addLoan({ personId, direction, amount, note, date, dueDate: due, accountId });
    }
    if (due !== null && useLedger.getState().settings.notifications) requestNotificationPermission().catch(() => {});
    haptic.success();
    router.back();
  };

  const del = () => {
    if (!editing) return;
    Alert.alert(t('add.deleteLoan'), editing.payments.length ? t('add.deleteLoanPayments', { n: editing.payments.length }) : t('common.cannotUndo'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeEntry(editing.id);
          haptic.warn();
          router.back();
        },
      },
    ]);
  };

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return summaries.filter((s) => !n || s.person.name.toLowerCase().includes(n));
  }, [summaries, q]);
  const exact = summaries.some((s) => s.person.name.toLowerCase() === q.trim().toLowerCase());

  const stepIndex = step === 'amount' ? 0 : step === 'person' ? 1 : 2;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton
          icon={step === 'amount' || editing ? 'close' : 'arrow-back'}
          label={t('common.back')}
          onPress={() => {
            if (editing || step === 'amount') router.back();
            else setStep(step === 'details' && !params.personId ? 'person' : 'amount');
          }}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="label">{editing ? t('add.editTitle') : t('add.title')}</T>
          {!editing && (
            <View style={{ flexDirection: 'row', gap: 5, marginTop: 6 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ width: i === stepIndex ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i <= stepIndex ? c.primary : c.border }} />
              ))}
            </View>
          )}
        </View>
        {editing ? <IconButton icon="trash-outline" label={t('common.delete')} color={c.danger} onPress={del} /> : <View style={{ width: 42 }} />}
      </View>

      {step === 'amount' && (
        <Animated.View key="amount" entering={FadeIn.duration(200)} exiting={FadeOutLeft.duration(150)} style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'flex-end', paddingBottom: insets.bottom + 14 }}>
          <T muted style={{ textAlign: 'center' }}>
            {t('add.howMuch')} <T v="label">120 ÷ 3</T>
          </T>
          <AmountKeypad value={expr} onChange={setExpr} currency={currency} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            {!personId && (
              <Button
                title={t('split.short')}
                icon="people-outline"
                kind="soft"
                onPress={() => router.replace(expr ? { pathname: '/split', params: { expr } } : '/split')}
                style={{ paddingHorizontal: 18 }}
              />
            )}
            <Button title={personId ? t('common.next') : t('add.choosePerson')} icon="arrow-forward" onPress={goNext} disabled={amount <= 0} style={{ flex: 1 }} />
          </View>
        </Animated.View>
      )}

      {step === 'person' && (
        <Animated.View key="person" entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(150)} style={{ flex: 1, paddingHorizontal: 18 }}>
          <T v="title" style={{ marginTop: 18, fontSize: 24 }}>
            {t('add.with', { amount: formatMoney(amount, currency) })}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 48, marginTop: 14 }}>
            <Ionicons name="search" size={18} color={c.textFaint} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('add.searchOrNew')}
              placeholderTextColor={c.textFaint}
              style={{ flex: 1, marginLeft: 8, color: c.text, fontSize: 16 }}
              autoFocus={summaries.length === 0}
              returnKeyType="done"
              onSubmitEditing={() => {
                if (q.trim() && !exact) choosePerson(addPerson({ name: q }).id);
                else if (filtered[0]) choosePerson(filtered[0].person.id);
              }}
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(s) => s.person.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 12, gap: 6 }}
            ListHeaderComponent={
              q.trim() && !exact ? (
                <PressableScale
                  onPress={() => choosePerson(addPerson({ name: q }).id)}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: radius.md, backgroundColor: c.primarySoft, marginBottom: 6 }}
                >
                  <Ionicons name="person-add" size={20} color={c.primary} />
                  <T v="label" color={c.primary} style={{ marginLeft: 10 }}>
                    {t('add.addNew', { name: q.trim() })}
                  </T>
                </PressableScale>
              ) : undefined
            }
            renderItem={({ item }) => (
              <PressableScale onPress={() => choosePerson(item.person.id)} style={{ flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: c.surface }}>
                <Avatar person={item.person} size={40} />
                <T v="label" style={{ flex: 1, marginLeft: 12, fontSize: 16 }}>
                  {item.person.name}
                </T>
                {item.net !== 0 && (
                  <T v="caption" color={item.net > 0 ? c.owed : c.owe} style={{ fontWeight: '700' }}>
                    {formatMoney(item.net, currency, { sign: true })}
                  </T>
                )}
              </PressableScale>
            )}
            ListFooterComponent={
              <PressableScale onPress={() => router.push('/import-contacts')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
                <Ionicons name="download-outline" size={18} color={c.primary} />
                <T v="label" color={c.primary} style={{ marginLeft: 6 }}>
                  {t('import.title')}
                </T>
              </PressableScale>
            }
          />
        </Animated.View>
      )}

      {step === 'details' && (
        <Animated.View key="details" entering={FadeInRight.duration(220)} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <PressableScale onPress={() => setStep('amount')} style={{ flex: 1, padding: 14, borderRadius: radius.lg, backgroundColor: c.surface }}>
                <T v="caption" muted>
                  {t('common.amount')}
                </T>
                <T v="money" style={{ fontSize: 22, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMoney(amount, currency)}
                </T>
              </PressableScale>
              <PressableScale onPress={() => setStep('person')} style={{ flex: 1, padding: 14, borderRadius: radius.lg, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center' }}>
                {person && <Avatar person={person} size={34} />}
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <T v="caption" muted>
                    {t('common.person')}
                  </T>
                  <T v="label" numberOfLines={1}>
                    {person?.name ?? t('common.choose')}
                  </T>
                </View>
              </PressableScale>
            </View>

            <T v="label" muted style={{ marginTop: 22, marginBottom: 10 }}>
              {t('add.direction')}
            </T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(['lent', 'borrowed'] as const).map((d) => {
                const active = direction === d;
                const col = d === 'lent' ? c.owed : c.owe;
                const soft = d === 'lent' ? c.owedSoft : c.oweSoft;
                return (
                  <PressableScale
                    key={d}
                    onPress={() => setDirection(d)}
                    style={{ flex: 1, padding: 16, borderRadius: radius.lg, backgroundColor: active ? soft : c.surface, borderWidth: 2, borderColor: active ? col : 'transparent' }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: col + '26', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={d === 'lent' ? 'arrow-up' : 'arrow-down'} size={20} color={col} />
                    </View>
                    <T v="h2" style={{ marginTop: 10 }} color={active ? col : c.text}>
                      {d === 'lent' ? t('add.iLent') : t('add.iBorrowed')}
                    </T>
                    <T v="caption" muted style={{ marginTop: 2 }}>
                      {d === 'lent' ? t('add.theyOweMe', { name: person ? firstName(person.name) : '…' }) : t('add.iOweThem', { name: person ? firstName(person.name) : '…' })}
                    </T>
                  </PressableScale>
                );
              })}
            </View>

            <AccountPicker value={accountId} onChange={setAccountId} label={direction === 'lent' ? t('accounts.paidFrom') : t('accounts.receivedIn')} />

            <T v="label" muted style={{ marginTop: 22, marginBottom: 10 }}>
              {t('common.note')}
            </T>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={t('add.notePlaceholder')}
              placeholderTextColor={c.textFaint}
              style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 15 }}
              maxLength={120}
            />

            <T v="label" muted style={{ marginTop: 22, marginBottom: 10 }}>
              {t('add.dueDate')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DUE_PRESETS.map((p) => {
                const target = p.days === null ? null : date + p.days * DAY;
                const active = p.days === null ? due === null : due !== null && Math.abs(due - target!) < DAY / 2;
                return <Chip key={p.label} label={t(p.label)} active={active} color={accent} onPress={() => setDue(target)} />;
              })}
              <Chip
                label={due && !DUE_PRESETS.some((p) => p.days !== null && Math.abs(due - (date + p.days * DAY)) < DAY / 2) ? formatDate(due) : t('common.pick')}
                icon="calendar-outline"
                active={!!due && !DUE_PRESETS.some((p) => p.days !== null && Math.abs(due - (date + p.days * DAY)) < DAY / 2)}
                color={accent}
                onPress={async () => {
                  const d = await pickDate(due ?? date + 7 * DAY, { minimumDate: new Date(date) });
                  if (d) setDue(d);
                }}
              />
            </View>

            <T v="label" muted style={{ marginTop: 22, marginBottom: 10 }}>
              {t('add.when')}
            </T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label={t('date.today')} active={formatDate(date) === formatDate(today)} color={accent} onPress={() => setDate(today)} />
              <Chip label={t('date.yesterday')} active={formatDate(date) === formatDate(today - DAY)} color={accent} onPress={() => setDate(today - DAY)} />
              <Chip
                label={formatDate(date) !== formatDate(today) && formatDate(date) !== formatDate(today - DAY) ? formatDate(date) : t('common.other')}
                icon="calendar-outline"
                active={formatDate(date) !== formatDate(today) && formatDate(date) !== formatDate(today - DAY)}
                color={accent}
                onPress={async () => {
                  const d = await pickDate(date, { maximumDate: new Date(today) });
                  if (d) setDate(d);
                }}
              />
            </View>
          </ScrollView>
          <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14, paddingTop: 8 }}>
            <Button
              title={editing ? t('common.saveChanges') : `${t('common.save')} · ${direction === 'lent' ? t('add.lent') : t('add.borrowed')} ${formatMoney(amount, currency)}`}
              icon="checkmark"
              color={accent}
              onPress={save}
              disabled={!personId || amount <= 0}
            />
          </View>
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}
