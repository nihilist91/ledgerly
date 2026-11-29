import { Ionicons } from '@expo/vector-icons';
import { Contact, ContactField, requestPermissionsAsync } from 'expo-contacts';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { Button, EmptyState, PressableScale, T } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { colorForName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useLedger } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

interface DeviceContact {
  key: string;
  name: string;
  phone: string | null;
  thumb: string | null;
}

const FIELDS = [ContactField.FULL_NAME, ContactField.GIVEN_NAME, ContactField.FAMILY_NAME, ContactField.PHONES, ContactField.THUMBNAIL] as const;

export default function ImportContacts() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const people = useLedger((s) => s.people);
  const addPerson = useLedger((s) => s.addPerson);
  const [state, setState] = useState<'loading' | 'denied' | 'ready'>('loading');
  const [list, setList] = useState<DeviceContact[]>([]);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const { granted } = await requestPermissionsAsync();
      if (!granted) {
        setState('denied');
        return;
      }
      const all = await Contact.getAllDetails(FIELDS);
      const mapped: DeviceContact[] = all
        .map((d, i) => {
          const name = (d.fullName || [d.givenName, d.familyName].filter(Boolean).join(' ')).trim();
          return { key: `${i}-${name}`, name, phone: d.phones?.[0]?.number ?? null, thumb: d.thumbnail ?? null };
        })
        .filter((d) => d.name)
        .sort((a, b) => a.name.localeCompare(b.name));
      setList(mapped);
      setState('ready');
    })().catch(() => setState('denied'));
  }, []);

  const existingNames = useMemo(() => new Set(people.map((p) => p.name.toLowerCase())), [people]);
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list.filter((d) => !n || d.name.toLowerCase().includes(n) || (d.phone ?? '').replace(/\s/g, '').includes(n.replace(/\s/g, '')));
  }, [list, q]);

  const toggle = (k: string) => {
    haptic.tap();
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  };

  const doImport = () => {
    const chosen = list.filter((d) => picked.has(d.key));
    chosen.forEach((d) => addPerson({ name: d.name, phone: d.phone, avatarUri: d.thumb, color: colorForName(d.name) }));
    haptic.success();
    router.back();
  };

  if (state === 'loading') return <ActivityIndicator style={{ marginTop: 40 }} color={c.primary} />;
  if (state === 'denied')
    return (
      <EmptyState
        icon="lock-closed-outline"
        title={t('import.permTitle')}
        body={t('import.permBody')}
        action={t('common.openSettings')}
        onAction={() => Linking.openSettings()}
      />
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 46 }}>
          <Ionicons name="search" size={18} color={c.textFaint} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('import.search', { n: list.length })} placeholderTextColor={c.textFaint} style={{ flex: 1, marginLeft: 8, color: c.text, fontSize: 15 }} />
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(d) => d.key}
        contentContainerStyle={{ padding: 18, gap: 6 }}
        initialNumToRender={20}
        renderItem={({ item }) => {
          const on = picked.has(item.key);
          const already = existingNames.has(item.name.toLowerCase());
          return (
            <PressableScale
              onPress={() => !already && toggle(item.key)}
              style={{ flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: on ? c.primarySoft : c.surface, opacity: already ? 0.5 : 1 }}
            >
              <Avatar person={{ name: item.name, color: colorForName(item.name), avatarUri: item.thumb }} size={40} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T v="label">{item.name}</T>
                <T v="caption" muted>
                  {already ? t('import.already') : item.phone ?? t('import.noNumber')}
                </T>
              </View>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? c.primary : c.textFaint} />
            </PressableScale>
          );
        }}
      />
      <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <Button title={picked.size ? t('import.importN', { n: picked.size }) : t('import.select')} icon="download-outline" onPress={doImport} disabled={!picked.size} />
      </View>
    </View>
  );
}
