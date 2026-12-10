import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AutoBackup } from '@/components/AutoBackup';
import { LockGate } from '@/components/LockGate';
import { WidgetSync } from '@/components/WidgetSync';
import { NotificationSync } from '@/components/NotificationSync';
import { useT } from '@/i18n/useT';
import { useLedger } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { useNotes } from '@/store/useNotes';
import { useTheme } from '@/theme';

// Open + migrate SQLite synchronously before the first frame.
useLedger.getState().init();
useMoney.getState().init();
useNotes.getState().init();

export default function RootLayout() {
  const c = useTheme();
  const t = useT();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  const base = c.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.bg, card: c.bg, text: c.text, border: c.border, primary: c.primary },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style={c.dark ? 'light' : 'dark'} />
          <NotificationSync />
          <AutoBackup />
          <WidgetSync />
          <LockGate>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
              headerStyle: { backgroundColor: c.bg },
              headerTintColor: c.text,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: c.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="person/[id]" options={{ title: '' }} />
            <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }} />
            <Stack.Screen name="settle" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('settle.title') }} />
            <Stack.Screen name="remind" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('remind.title') }} />
            <Stack.Screen name="contact-form" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('common.person') }} />
            <Stack.Screen name="import-contacts" options={{ title: t('import.title') }} />
            <Stack.Screen name="split" options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }} />
            <Stack.Screen name="insights" options={{ title: t('insights.title') }} />
            <Stack.Screen name="trip" options={{ headerShown: false }} />
            <Stack.Screen name="expense" options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }} />
            <Stack.Screen name="bill" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('bills.title') }} />
            <Stack.Screen name="budgets" options={{ title: t('budget.title') }} />
            <Stack.Screen name="jar/[id]" options={{ title: '' }} />
            <Stack.Screen name="settings" options={{ title: t('tabs.settings') }} />
            <Stack.Screen name="note" options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }} />
            <Stack.Screen name="recap" options={{ title: '' }} />
            <Stack.Screen name="account/[id]" options={{ title: '' }} />
            <Stack.Screen name="account-form" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('accounts.new') }} />
            <Stack.Screen name="regular/[id]" options={{ title: '' }} />
            <Stack.Screen name="regular-form" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('regulars.new') }} />
            <Stack.Screen name="inbox" options={{ title: t('inbox.title') }} />
            <Stack.Screen name="transfer" options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }} />
            <Stack.Screen name="income" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('income.title') }} />
            <Stack.Screen name="dart" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('dart.title') }} />
            <Stack.Screen name="jar-form" options={{ presentation: 'modal', animation: 'slide_from_bottom', title: t('jars.new') }} />
          </Stack>
          </LockGate>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
