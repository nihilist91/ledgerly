import { Image, Text, View } from 'react-native';
import { initials } from '@/lib/format';
import type { Person } from '@/lib/types';
import { useTheme } from '@/theme';

export function Avatar({ person, size = 44, ring }: { person: Pick<Person, 'name' | 'color' | 'avatarUri'>; size?: number; ring?: string }) {
  const c = useTheme();
  const inner = person.avatarUri ? (
    <Image source={{ uri: person.avatarUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: person.color + (c.dark ? '33' : '22'),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: person.color, fontWeight: '700', fontSize: size * 0.38, letterSpacing: 0.3 }}>{initials(person.name)}</Text>
    </View>
  );
  if (!ring) return inner;
  return <View style={{ padding: 2, borderRadius: size, borderWidth: 2, borderColor: ring }}>{inner}</View>;
}
