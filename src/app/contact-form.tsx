import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { Button, PressableScale, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { AVATAR_COLORS, colorForName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useLedger } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

export default function ContactForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const existing = useLedger((s) => s.people.find((p) => p.id === id));
  const { addPerson, updatePerson, removePerson } = useLedger.getState();

  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [color, setColor] = useState<string | null>(existing?.color ?? null);
  const [keepPhoto, setKeepPhoto] = useState(!!existing?.avatarUri);

  const effectiveColor = color ?? colorForName(name || '?');

  const save = () => {
    if (!name.trim()) return;
    if (existing) {
      updatePerson({ ...existing, name: name.trim(), phone: phone.trim() || null, color: effectiveColor, avatarUri: keepPhoto ? existing.avatarUri : null });
      router.back();
    } else {
      const p = addPerson({ name, phone, color: effectiveColor });
      router.replace({ pathname: '/person/[id]', params: { id: p.id } });
    }
    haptic.success();
  };

  const del = () =>
    Alert.alert(t('contact.deleteTitle', { name: existing?.name ?? '' }), t('contact.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removePerson(existing!.id);
          haptic.warn();
          router.dismissAll();
        },
      },
    ]);

  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 14, height: 52, color: c.text, fontSize: 16 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: existing ? t('contact.edit') : t('contact.new') }} />
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginVertical: 10 }}>
          <Avatar person={{ name: name || '?', color: effectiveColor, avatarUri: keepPhoto ? existing?.avatarUri ?? null : null }} size={84} />
          {existing?.avatarUri && (
            <PressableScale onPress={() => setKeepPhoto((k) => !k)} style={{ marginTop: 8 }}>
              <T v="caption" color={c.primary} style={{ fontWeight: '700' }}>
                {keepPhoto ? t('contact.useInitials') : t('contact.usePhoto')}
              </T>
            </PressableScale>
          )}
        </View>

        <T v="label" muted style={{ marginTop: 14, marginBottom: 8 }}>
          {t('common.name')}
        </T>
        <TextInput value={name} onChangeText={setName} placeholder={t('contact.namePlaceholder')} placeholderTextColor={c.textFaint} style={input} autoFocus={!existing} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('contact.phone')}
        </T>
        <TextInput value={phone} onChangeText={setPhone} placeholder="+212 6…" placeholderTextColor={c.textFaint} keyboardType="phone-pad" style={input} />

        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('contact.colour')}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {AVATAR_COLORS.map((col) => (
            <PressableScale
              key={col}
              onPress={() => setColor(col)}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: col, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: effectiveColor === col ? c.text : 'transparent' }}
            >
              {effectiveColor === col && <Ionicons name="checkmark" size={18} color="#fff" />}
            </PressableScale>
          ))}
        </View>

        {!existing && (
          <PressableScale
            onPress={() => router.replace('/import-contacts')}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 26, padding: 14, borderRadius: radius.md, backgroundColor: c.primarySoft }}
          >
            <Ionicons name="download-outline" size={18} color={c.primary} />
            <T v="label" color={c.primary} style={{ marginLeft: 8 }}>
              {t('contact.importInstead')}
            </T>
          </PressableScale>
        )}

        {existing && <Button title={t('contact.delete')} icon="trash-outline" kind="danger" onPress={del} style={{ marginTop: 30 }} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={existing ? t('common.save') : t('people.add')} icon="checkmark" onPress={save} disabled={!name.trim()} />
      </View>
    </View>
  );
}
