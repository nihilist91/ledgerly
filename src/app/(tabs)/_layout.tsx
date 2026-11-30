import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@/components/ui';
import type { TKey } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme';

const TABS: { name: string; title: TKey; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'tabs.home', icon: 'home-outline', iconActive: 'home' },
  { name: 'people', title: 'tabs.people', icon: 'people-outline', iconActive: 'people' },
  { name: 'souk', title: 'tabs.souk', icon: 'basket-outline', iconActive: 'basket' },
  { name: 'wallet', title: 'tabs.wallet', icon: 'wallet-outline', iconActive: 'wallet' },
  { name: 'notes', title: 'tabs.notes', icon: 'document-text-outline', iconActive: 'document-text' },
];

export default function TabsLayout() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textFaint,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11.5 },
        sceneStyle: { backgroundColor: c.bg },
      }}
      screenListeners={{ tabPress: () => haptic.tap() }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? tab.iconActive : tab.icon} size={size - 2} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
