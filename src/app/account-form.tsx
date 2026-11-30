import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, PressableScale, T, type IconName } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { AVATAR_COLORS } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { toMinor } from '@/lib/money';
import { ACCOUNT_ICON, ACCOUNT_KINDS, type AccountKind } from '@/lib/walletTypes';
import { useLedger } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

const PRESETS: { name: string; kind: AccountKind; color: string }[] = [
  { name: 'TGR', kind: 'bank', color: '#D9A21B' },
  { name: 'BMCE', kind: 'bank', color: '#2D9CDB' },
  { name: 'CIH', kind: 'bank', color: '#9B5DE5' },
  { name: 'Barid Bank', kind: 'bank', color: '#F08A24' },
];

export default function AccountForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useMoney((s) => s.accounts.find((a) => a.id === id));
  const { saveAccount, removeAccount } = useMoney.getState();
  const defaultId = useLedger((s) => s.settings.defaultAccountId);
  const setSetting = useLedger((s) => s.setSetting);

  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(existing?.kind ?? 'bank');
  const [color, setColor] = useState(existing?.color ?? AVATAR_COLORS[1]);
  const [balance, setBalance] = useState('');
  const [isDefault, setIsDefault] = useState(existing ? defaultId === existing.id : !defaultId);
  const [archived, setArchived] = useState(existing?.archived ?? false);

  const save = () => {
    if (!name.trim()) return;
    const now = Date.now();
    const acc = saveAccount({
      id: existing?.id,
      createdAt: existing?.createdAt,
      name: name.trim(),
      kind,
      color,
      // For a new account the balance typed now is the starting point; older movements are already in it.
      opening: existing ? existing.opening : toMinor(evaluateLive(balance) ?? 0),
      openingDate: existing ? existing.openingDate : now,
      archived,
    });
    if (isDefault) setSetting('defaultAccountId', acc.id);
    else if (defaultId === acc.id) setSetting('defaultAccountId', '');
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('accounts.deleteTitle', { name: existing?.name ?? '' }), t('accounts.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeAccount(existing!.id);
          router.dismissTo('/wallet');
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 52, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('accounts.edit') : t('accounts.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        {!existing && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {PRESETS.map((p) => (
              <Chip
                key={p.name}
                label={p.name}
                onPress={() => {
                  setName(p.name);
                  setKind(p.kind);
                  setColor(p.color);
                }}
              />
            ))}
            <Chip
              label={t('accounts.cash')}
              icon="cash-outline"
              onPress={() => {
                setName(t('accounts.cash'));
                setKind('cash');
                setColor('#12A27A');
              }}
            />
          </View>
        )}
        <T v="label" muted style={{ marginBottom: 8 }}>
          {t('common.name')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('accounts.namePlaceholder')} placeholderTextColor={c.textFaint} style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('accounts.kind')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ACCOUNT_KINDS.map((k) => (
            <Chip key={k} label={t(`accounts.kind.${k}`)} icon={ACCOUNT_ICON[k] as IconName} active={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>

        {!existing && (
          <>
            <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
              {t('accounts.balanceNow')}
            </T>
            <TextInput value={balance} onChangeText={setBalance} placeholder="0" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />
            <T v="caption" faint style={{ marginTop: 6 }}>
              {t('accounts.balanceHint')}
            </T>
          </>
        )}

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('contact.colour')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {AVATAR_COLORS.map((col) => (
            <PressableScale
              key={col}
              onPress={() => setColor(col)}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: col, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: color === col ? c.text : 'transparent' }}
            >
              {color === col && <Ionicons name="checkmark" size={18} color="#fff" />}
            </PressableScale>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
          <View style={{ flex: 1, paddingEnd: 10 }}>
            <T v="label">{t('accounts.default')}</T>
            <T v="caption" muted>
              {t('accounts.defaultSub')}
            </T>
          </View>
          <Switch value={isDefault} onValueChange={setIsDefault} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
        </View>
        {existing && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
            <View style={{ flex: 1, paddingEnd: 10 }}>
              <T v="label">{t('accounts.archived')}</T>
              <T v="caption" muted>
                {t('accounts.archivedSub')}
              </T>
            </View>
            <Switch value={archived} onValueChange={setArchived} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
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
