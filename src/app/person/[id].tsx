import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Linking, Platform, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { KarmaPill } from '@/components/KarmaBadge';
import { LedgerItem, type LedgerRow } from '@/components/LedgerItem';
import { IconButton, PressableScale, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { firstName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { startOfDay } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

function Action({ icon, label, onPress, color, disabled }: { icon: IconName; label: string; onPress: () => void; color: string; disabled?: boolean }) {
  const c = useTheme();
  return (
    <PressableScale onPress={onPress} disabled={disabled} style={{ alignItems: 'center', flex: 1, opacity: disabled ? 0.4 : 1 }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: color + '1F', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={21} color={color} />
      </View>
      <T v="caption" style={{ marginTop: 6, fontWeight: '600' }} color={c.textMuted}>
        {label}
      </T>
    </PressableScale>
  );
}

export default function PersonLedger() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const entries = useLedger((s) => s.entries);
  const addNote = useLedger((s) => s.addNote);
  const netOut = useLedger((s) => s.netOut);
  const { summaries, loans } = useSnapshot();
  const summary = summaries.find((s) => s.person.id === id);
  const [note, setNote] = useState('');

  const rows = useMemo<LedgerRow[]>(() => {
    const mine = entries.filter((e) => e.personId === id).sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
    const out: LedgerRow[] = [];
    let lastDay = -1;
    for (const e of mine) {
      const d = startOfDay(e.date);
      if (d !== lastDay) {
        out.push({ kind: 'day', ts: e.date, key: 'day-' + d });
        lastDay = d;
      }
      if (e.kind === 'loan') {
        const l = loans.get(e.id);
        if (l) out.push({ kind: 'loan', loan: l });
      } else if (e.kind === 'payment') out.push({ kind: 'payment', entry: e, loan: e.loanId ? loans.get(e.loanId) : undefined });
      else out.push({ kind: 'note', entry: e });
    }
    return out.reverse(); // inverted list → newest at the bottom like a chat
  }, [entries, loans, id]);

  if (!summary) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <T muted>{t('person.removed')}</T>
      </View>
    );
  }

  const { person, net, owedToMe, iOwe, karma } = summary;
  const tone = net > 0 ? c.owed : net < 0 ? c.owe : c.textMuted;
  const hasOpen = summary.activeLoans.length > 0;
  const mutual = owedToMe > 0 && iOwe > 0;

  const confirmNetOut = () => {
    const offset = Math.min(owedToMe, iOwe);
    Alert.alert(
      t('netout.title'),
      `${t('netout.cancelOut', { amount: formatMoney(offset, currency) })} ${net === 0 ? t('netout.willSquare') : net > 0 ? t('netout.theyStill', { name: firstName(person.name), amount: formatMoney(net, currency) }) : t('netout.youStill', { amount: formatMoney(-net, currency) })}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('netout.confirm'),
          onPress: () => {
            netOut(person.id);
            haptic.success();
          },
        },
      ],
    );
  };

  const settle = () => {
    if (mutual) {
      // Android shows at most 3 buttons; tapping outside dismisses.
      Alert.alert(
        t('person.settleWith', { name: firstName(person.name) }),
        t('person.mutualWhat'),
        [
          { text: t('person.theyPaidMe'), onPress: () => router.push({ pathname: '/settle', params: { personId: person.id, direction: 'lent' } }) },
          { text: t('person.iPaidThem'), onPress: () => router.push({ pathname: '/settle', params: { personId: person.id, direction: 'borrowed' } }) },
          { text: t('action.netOut'), onPress: confirmNetOut },
        ],
        { cancelable: true },
      );
    } else {
      router.push({ pathname: '/settle', params: { personId: person.id, direction: owedToMe > 0 ? 'lent' : 'borrowed' } });
    }
  };

  const sendNote = () => {
    if (!note.trim()) return;
    addNote(person.id, note);
    setNote('');
    haptic.light();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {person.phone && <IconButton icon="call-outline" size={19} label={t('person.call')} onPress={() => Linking.openURL(`tel:${person.phone}`)} />}
              <IconButton icon="create-outline" size={19} label={t('action.edit')} onPress={() => router.push({ pathname: '/contact-form', params: { id: person.id } })} />
            </View>
          ),
        }}
      />

      <Animated.View entering={FadeIn.duration(300)} style={{ alignItems: 'center', paddingHorizontal: 18, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <Avatar person={person} size={64} />
        <T v="h2" style={{ marginTop: 10, fontSize: 21 }}>
          {person.name}
        </T>
        <T v="display" color={tone} style={{ fontSize: 32, marginTop: 4 }}>
          {net === 0 ? formatMoney(0, currency) : formatMoney(Math.abs(net), currency)}
        </T>
        <T v="caption" color={tone} style={{ fontWeight: '600' }}>
          {net > 0 ? t('person.owesYou', { name: firstName(person.name) }) : net < 0 ? t('person.youOwe', { name: firstName(person.name) }) : hasOpen ? t('person.balanced') : t('person.allSettled')}
          {mutual ? `  ·  ${formatMoney(owedToMe, currency)} ↔ ${formatMoney(iOwe, currency)}` : ''}
        </T>
        <View style={{ marginTop: 10 }}>
          <KarmaPill karma={karma} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 16, alignSelf: 'stretch' }}>
          <Action icon="add" label={t('action.add')} color={c.primary} onPress={() => router.push({ pathname: '/add', params: { personId: person.id } })} />
          <Action icon="checkmark-done" label={t('action.settle')} color={c.owed} onPress={settle} disabled={!hasOpen} />
          <Action icon="chatbubble-ellipses-outline" label={t('action.remind')} color={c.amber} onPress={() => router.push({ pathname: '/remind', params: { personId: person.id } })} disabled={owedToMe === 0} />
          <Action icon="git-merge-outline" label={t('action.netOut')} color={c.owe} onPress={confirmNetOut} disabled={!mutual} />
        </View>
      </Animated.View>

      {rows.length === 0 ? (
        // Shown outside the inverted list: Android mirrors an inverted list's empty view.
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
          <T muted style={{ textAlign: 'center' }}>
            {t('person.empty', { name: firstName(person.name) })}
          </T>
        </View>
      ) : (
        <FlatList
          inverted
          data={rows}
          keyExtractor={(r) => (r.kind === 'day' ? r.key : r.kind === 'loan' ? r.loan.id : r.entry.id)}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12 }}
          renderItem={({ item, index }) => <LedgerItem row={item} currency={currency} personName={person.name} index={index} />}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10), borderTopWidth: 0.5, borderTopColor: c.border, backgroundColor: c.surface }}>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('person.notePlaceholder')}
          placeholderTextColor={c.textFaint}
          onSubmitEditing={sendNote}
          returnKeyType="send"
          style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 16, height: 44, color: c.text, fontSize: 15 }}
        />
        <View style={{ marginLeft: 8 }}>
          {note.trim() ? (
            <IconButton icon="send" size={20} label={t('common.save')} color={c.onPrimary} bg={c.primary} onPress={sendNote} />
          ) : (
            <IconButton icon="add" size={22} label={t('action.add')} color={c.onPrimary} bg={c.primary} onPress={() => router.push({ pathname: '/add', params: { personId: person.id } })} />
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
