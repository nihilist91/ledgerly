import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, PressableScale, T } from '@/components/ui';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { AVATAR_COLORS } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { plainAmount, toMinor } from '@/lib/money';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function JarForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useMoney((s) => s.jars.find((j) => j.id === id));
  const saveJar = useMoney((s) => s.saveJar);
  const [name, setName] = useState(existing?.name ?? '');
  const [target, setTarget] = useState(existing ? plainAmount(existing.target) : '');
  const [color, setColor] = useState(existing?.color ?? AVATAR_COLORS[0]);
  const targetMinor = toMinor(evaluateLive(target) ?? 0);

  const save = () => {
    if (!name.trim() || targetMinor <= 0) return;
    saveJar({ id: existing?.id, createdAt: existing?.createdAt, name: name.trim(), target: targetMinor, color });
    haptic.success();
    router.back();
  };

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 52, color: c.text, fontSize: 16, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('jars.edit') : t('jars.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="trophy" size={40} color={color} />
          </View>
        </View>
        <T v="label" muted style={{ marginTop: 10, marginBottom: 8 }}>
          {t('jars.goal')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('jars.goalPlaceholder')} placeholderTextColor={c.textFaint} style={input} autoFocus={!existing} />
        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('jars.target')}
        </T>
        <TextInput value={target} onChangeText={setTarget} placeholder="3000" placeholderTextColor={c.textFaint} keyboardType="decimal-pad" style={input} />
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
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={t('common.save')} icon="checkmark" onPress={save} disabled={!name.trim() || targetMinor <= 0} />
      </View>
    </View>
  );
}
