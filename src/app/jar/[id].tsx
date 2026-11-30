import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountSheet } from '@/components/Sheets';
import { Button, Card, IconButton, PressableScale, ProgressBar, SectionHeader, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { useDefaultAccountId } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { jarBalance, useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function JarDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const jar = useMoney((s) => s.jars.find((j) => j.id === id));
  const moves = useMoney((s) => s.jarMoves);
  const { moveJar, removeMove, removeJar } = useMoney.getState();
  const [sheet, setSheet] = useState<'in' | 'out' | null>(null);
  const defaultAccount = useDefaultAccountId('savings');

  if (!jar) return null;
  const bal = jarBalance(moves, jar.id);
  const mine = moves.filter((m) => m.jarId === jar.id);
  const ratio = jar.target ? bal / jar.target : 0;
  const done = bal >= jar.target;

  const del = () =>
    Alert.alert(t('jars.deleteTitle', { name: jar.name }), t('jars.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeJar(jar.id);
          router.back();
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: jar.name,
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <IconButton icon="create-outline" size={19} label={t('action.edit')} onPress={() => router.push({ pathname: '/jar-form', params: { id: jar.id } })} />
              <IconButton icon="trash-outline" size={19} label={t('common.delete')} color={c.danger} onPress={del} />
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
        <Animated.View entering={FadeInDown.duration(350)}>
          <Card style={{ borderRadius: radius.xl, padding: 22, alignItems: 'center' }}>
            <View style={{ width: 70, height: 70, borderRadius: 24, backgroundColor: jar.color + '26', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="trophy" size={34} color={jar.color} />
            </View>
            <T v="display" color={jar.color} style={{ marginTop: 12 }}>
              {formatMoney(bal, currency)}
            </T>
            <T muted>{t('jars.of', { amount: formatMoney(jar.target, currency) })}</T>
            <View style={{ alignSelf: 'stretch', marginTop: 16 }}>
              <ProgressBar value={ratio} color={jar.color} height={10} />
            </View>
            <T v="label" color={done ? c.owed : c.textMuted} style={{ marginTop: 10 }}>
              {done ? t('jars.reached') : t('jars.toGo', { amount: formatMoney(jar.target - bal, currency), pct: Math.round(ratio * 100) })}
            </T>
          </Card>
        </Animated.View>

        <SectionHeader title={t('jars.history')} />
        {mine.length === 0 ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 12 }}>
            {t('jars.noMoves')}
          </T>
        ) : (
          <Card padded={false}>
            {mine.map((m, i) => (
              <PressableScale
                key={m.id}
                onLongPress={() =>
                  Alert.alert(t('jars.undoMove'), formatMoney(m.amount, currency), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('common.delete'), style: 'destructive', onPress: () => removeMove(m.id) },
                  ])
                }
                style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
              >
                <Ionicons name={m.amount > 0 ? 'arrow-down-circle' : 'arrow-up-circle'} size={22} color={m.amount > 0 ? c.owed : c.owe} />
                <T style={{ flex: 1, marginStart: 10 }}>{m.amount > 0 ? t('jars.added') : t('jars.withdrew')}</T>
                <T v="caption" muted style={{ marginEnd: 10 }}>
                  {formatDate(m.date)}
                </T>
                <T v="money" color={m.amount > 0 ? c.owed : c.owe}>
                  {formatMoney(m.amount, currency, { sign: true })}
                </T>
              </PressableScale>
            ))}
          </Card>
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('jars.withdraw')} icon="remove" kind="soft" onPress={() => setSheet('out')} style={{ flex: 1 }} disabled={bal <= 0} />
        <Button title={t('jars.add')} icon="add" color={jar.color} onPress={() => setSheet('in')} style={{ flex: 1 }} />
      </View>
      {sheet && (
        <AmountSheet
          visible
          title={sheet === 'in' ? t('jars.add') : t('jars.withdraw')}
          subtitle={jar.name}
          confirmLabel={t('common.save')}
          accent={sheet === 'in' ? jar.color : c.owe}
          account={{ initial: defaultAccount, label: sheet === 'in' ? t('accounts.takenFrom') : t('accounts.receivedIn') }}
          onConfirm={(amt, acc) => {
            moveJar(jar.id, sheet === 'in' ? amt : -Math.min(amt, bal), null, acc);
            setSheet(null);
            haptic.success();
            if (sheet === 'in' && bal < jar.target && bal + amt >= jar.target) Alert.alert('🎉', t('jars.reached'));
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </View>
  );
}
