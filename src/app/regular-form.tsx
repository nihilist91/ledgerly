import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountPicker } from '@/components/AccountPicker';
import { Button, Chip, PressableScale, T, type IconName } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { haptic } from '@/lib/haptics';
import { toMinor } from '@/lib/money';
import { CATEGORIES, CATEGORY_META, REGULAR_ICONS, type Category, type RegularKind } from '@/lib/walletTypes';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

type Preset = { key: string; amount: number; category: Category; kind: RegularKind; icon: string };
const PRESETS: Preset[] = [
  { key: 'football', amount: 6, category: 'fun', kind: 'each', icon: 'football-outline' },
  { key: 'breakfast', amount: 100, category: 'cafe', kind: 'pot', icon: 'cafe-outline' },
  { key: 'cafe', amount: 10, category: 'cafe', kind: 'each', icon: 'cafe-outline' },
  { key: 'gym', amount: 150, category: 'fun', kind: 'each', icon: 'barbell-outline' },
  { key: 'hammam', amount: 15, category: 'health', kind: 'each', icon: 'water-outline' },
  { key: 'barber', amount: 30, category: 'other', kind: 'each', icon: 'cut-outline' },
];

export default function RegularForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useMoney((s) => s.regulars.find((r) => r.id === id));
  const { saveRegular, removeRegular } = useMoney.getState();

  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount / 100) : '');
  const [kind, setKind] = useState<RegularKind>(existing?.kind ?? 'each');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'fun');
  const [icon, setIcon] = useState(existing?.icon ?? 'football-outline');
  const [accountId, setAccountId] = useState<string | null>(existing?.accountId ?? null);
  const [active, setActive] = useState(existing?.active ?? true);

  const minor = toMinor(evaluateLive(amount) ?? 0);
  const ok = !!name.trim() && minor > 0;

  const save = () => {
    if (!ok) return;
    saveRegular({ id: existing?.id, createdAt: existing?.createdAt, name: name.trim(), amount: minor, kind, category, icon, accountId, active });
    haptic.success();
    router.back();
  };

  const del = () =>
    Alert.alert(t('regulars.deleteTitle', { name: existing?.name ?? '' }), t('regulars.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeRegular(existing!.id);
          router.dismissTo('/wallet');
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 52, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('regulars.edit') : t('regulars.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        {!existing && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {PRESETS.map((p) => (
              <Chip
                key={p.key}
                label={t(`regulars.preset.${p.key}` as 'regulars.preset.football')}
                icon={p.icon as IconName}
                onPress={() => {
                  setName(t(`regulars.preset.${p.key}` as 'regulars.preset.football'));
                  setAmount(String(p.amount));
                  setKind(p.kind);
                  setCategory(p.category);
                  setIcon(p.icon);
                }}
              />
            ))}
          </View>
        )}

        <T v="label" muted style={{ marginBottom: 8 }}>
          {t('common.name')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('regulars.namePlaceholder')} placeholderTextColor={c.textFaint} style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('regulars.kind')}
        </T>
        <View style={{ gap: 8 }}>
          {(['each', 'pot'] as const).map((k) => (
            <PressableScale
              key={k}
              onPress={() => setKind(k)}
              style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.md, backgroundColor: kind === k ? c.primarySoft : c.surface, borderWidth: 1.5, borderColor: kind === k ? c.primary : 'transparent' }}
            >
              <Ionicons name={k === 'each' ? 'repeat-outline' : 'beaker-outline'} size={20} color={kind === k ? c.primary : c.textMuted} />
              <View style={{ flex: 1, marginStart: 10 }}>
                <T v="label">{t(`regulars.kind.${k}`)}</T>
                <T v="caption" muted>
                  {t(`regulars.kind.${k}Sub`)}
                </T>
              </View>
            </PressableScale>
          ))}
        </View>

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {kind === 'pot' ? t('regulars.amountPot') : t('regulars.amountEach')}
        </T>
        <TextInput value={amount} onChangeText={setAmount} placeholder="0" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />

        <View style={{ marginTop: 6 }}>
          <AccountPicker value={accountId} onChange={setAccountId} label={t('regulars.usualAccount')} />
        </View>

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('regulars.category')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.filter((k) => k !== 'debt' && k !== 'bills').map((k) => (
            <Chip key={k} label={t(`cat.${k}`)} icon={CATEGORY_META[k].icon as IconName} active={category === k} onPress={() => setCategory(k)} />
          ))}
        </View>

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('regulars.icon')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {REGULAR_ICONS.map((ic) => (
            <PressableScale
              key={ic}
              onPress={() => setIcon(ic)}
              style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === ic ? c.primarySoft : c.surface, borderWidth: 1.5, borderColor: icon === ic ? c.primary : 'transparent' }}
            >
              <Ionicons name={ic as IconName} size={20} color={icon === ic ? c.primary : c.textMuted} />
            </PressableScale>
          ))}
        </View>

        {existing && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, backgroundColor: c.surface, borderRadius: radius.md, padding: 14 }}>
            <View style={{ flex: 1, paddingEnd: 10 }}>
              <T v="label">{t('bills.active')}</T>
              <T v="caption" muted>
                {t('regulars.activeSub')}
              </T>
            </View>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
          </View>
        )}
        {existing && <Button title={t('common.delete')} icon="trash-outline" kind="danger" onPress={del} style={{ marginTop: 24 }} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('common.save')} icon="checkmark" onPress={save} disabled={!ok} />
      </View>
    </View>
  );
}
