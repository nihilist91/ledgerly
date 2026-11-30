import { Ionicons } from '@expo/vector-icons';
import { reloadAppAsync } from 'expo';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, PressableScale, SectionHeader, Segmented, T, type IconName } from '@/components/ui';
import * as repo from '@/db/repo';
import { applyDirection, isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { authenticate, lockAvailability } from '@/lib/appLock';
import { exportCsv, exportExpensesCsv, exportJson, pickBackup } from '@/lib/backup';
import { formatDate, formatTime } from '@/lib/format';
import { sendBackupToTelegram } from '@/lib/telegramBackup';
import { haptic } from '@/lib/haptics';
import { CURRENCIES } from '@/lib/money';
import { requestNotificationPermission } from '@/lib/notifications';
import type { Lang, ThemeMode, Tone } from '@/lib/types';
import { useLedger } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

function Row({ icon, title, sub, right, onPress, danger }: { icon: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void; danger?: boolean }) {
  const c = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: danger ? c.oweSoft : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={danger ? c.danger : c.text} />
      </View>
      <View style={{ flex: 1, marginStart: 12 }}>
        <T v="label" color={danger ? c.danger : undefined}>
          {title}
        </T>
        {sub && (
          <T v="caption" muted>
            {sub}
          </T>
        )}
      </View>
      {right ?? (onPress ? <Ionicons name={isRTL() ? 'chevron-back' : 'chevron-forward'} size={18} color={c.textFaint} /> : null)}
    </View>
  );
  return onPress ? <PressableScale onPress={onPress}>{body}</PressableScale> : body;
}

function SwitchRow({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, paddingEnd: 12 }}>
        <T v="label">{title}</T>
        <T v="caption" muted>
          {sub}
        </T>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.primary, false: c.surfaceAlt }} thumbColor="#fff" />
    </View>
  );
}

export default function SettingsScreen() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const settings = useLedger((s) => s.settings);
  const setSetting = useLedger((s) => s.setSetting);
  const refresh = useLedger((s) => s.refresh);
  const refreshMoney = useMoney((s) => s.refresh);
  const peopleCount = useLedger((s) => s.people.length);
  const entryCount = useLedger((s) => s.entries.length);
  const expenseCount = useMoney((s) => s.expenses.length);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(settings.userName);
  const [tgToken, setTgToken] = useState(settings.backupToken);
  const [tgChat, setTgChat] = useState(settings.backupChatId);

  const sendTelegramNow = () =>
    run(async () => {
      setSetting('backupToken', tgToken.trim());
      setSetting('backupChatId', tgChat.trim());
      const r = await sendBackupToTelegram(tgToken, tgChat);
      if (r.ok) {
        setSetting('lastBackupAt', Date.now());
        haptic.success();
        Alert.alert('✓', t('tgbackup.sent'));
      } else {
        Alert.alert(t('tgbackup.failed'), r.error ?? '');
      }
    });

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const reloadAll = () => {
    refresh();
    refreshMoney();
    haptic.success();
  };

  const changeLang = (l: Lang) => {
    setSetting('lang', l);
    haptic.tap();
    if (applyDirection(l)) {
      // Switching between left-to-right and right-to-left needs a restart of the JS app.
      Alert.alert(t('settings.restartTitle'), t('settings.restartBody'), [
        { text: t('settings.later'), style: 'cancel' },
        { text: t('settings.restartNow'), onPress: () => reloadAppAsync().catch(() => {}) },
      ]);
    }
  };

  const restore = () =>
    run(async () => {
      const data = await pickBackup();
      if (!data) return;
      Alert.alert(t('backup.restoreTitle'), t('backup.restoreBody', { p: data.people.length, e: data.entries.length, x: data.money?.expenses?.length ?? 0 }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('backup.merge'),
          onPress: () => {
            repo.importAll(data, 'merge');
            reloadAll();
          },
        },
        {
          text: t('backup.replace'),
          style: 'destructive',
          onPress: () => {
            repo.importAll(data, 'replace');
            reloadAll();
          },
        },
      ]);
    });

  const wipe = () =>
    Alert.alert(t('settings.eraseTitle'), t('settings.eraseBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.erase'),
        style: 'destructive',
        onPress: () => {
          repo.wipeAll();
          refresh();
          refreshMoney();
          haptic.warn();
        },
      },
    ]);

  const toggleNotifications = async (on: boolean) => {
    if (!on) {
      setSetting('notifications', false);
      return;
    }
    if (await requestNotificationPermission()) {
      setSetting('notifications', true);
      haptic.success();
    } else {
      Alert.alert(t('settings.notifBlocked'), t('settings.notifBlockedBody'), [
        { text: t('settings.later'), style: 'cancel' },
        { text: t('common.openSettings'), onPress: () => Linking.openSettings() },
      ]);
    }
  };

  const toggleLock = async (on: boolean) => {
    if (on) {
      const avail = await lockAvailability();
      if (!avail.ok) {
        Alert.alert(t('settings.lockNeeded'), t(avail.reason === 'biometric' ? 'settings.lockNeededBio' : 'settings.lockNeededPin'));
        return;
      }
    }
    if (await authenticate(on ? t('settings.lockConfirmOn') : t('settings.lockConfirmOff'))) {
      setSetting('appLock', on);
      haptic.success();
    }
  };

  const divider = <View style={{ height: 0.5, backgroundColor: c.border, marginStart: 60 }} />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('tabs.settings') }} />

      <SectionHeader title={t('settings.language')} />
      <Card>
        <Segmented<Lang>
          value={settings.lang}
          onChange={changeLang}
          options={[
            { value: 'ar', label: 'العربية' },
            { value: 'fr', label: 'Français' },
            { value: 'en', label: 'English' },
          ]}
        />
        <T v="caption" muted style={{ marginTop: 10 }}>
          {t('settings.languageHint')}
        </T>
      </Card>

      <SectionHeader title={t('settings.appearance')} />
      <Card>
        <Segmented<ThemeMode>
          value={settings.theme}
          onChange={(v) => setSetting('theme', v)}
          options={[
            { value: 'system', label: t('settings.system') },
            { value: 'light', label: t('settings.light') },
            { value: 'dark', label: t('settings.dark') },
          ]}
        />
        <View style={{ marginTop: 16 }}>
          <SwitchRow title={t('settings.haptics')} sub={t('settings.hapticsSub')} value={settings.haptics} onChange={(v) => setSetting('haptics', v)} />
        </View>
      </Card>

      <SectionHeader title={t('settings.notifications')} />
      <Card>
        <SwitchRow title={t('settings.reminders')} sub={t('settings.remindersSub')} value={settings.notifications} onChange={toggleNotifications} />
        {settings.notifications && (
          <>
            <T v="caption" muted style={{ marginTop: 14, marginBottom: 8 }}>
              {t('settings.timeOfDay')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[8, 9, 12, 18, 20].map((h) => (
                <Chip key={h} label={`${String(h).padStart(2, '0')}:00`} active={settings.notifyHour === h} onPress={() => setSetting('notifyHour', h)} />
              ))}
            </View>
          </>
        )}
      </Card>

      <SectionHeader title={t('settings.security')} />
      <Card>
        <SwitchRow title={t('settings.appLock')} sub={t('settings.appLockSub')} value={settings.appLock} onChange={toggleLock} />
      </Card>

      <SectionHeader title={t('settings.currency')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {CURRENCIES.map((cur) => (
          <Chip key={cur.code} label={`${cur.code} · ${cur.symbol}`} active={settings.currency === cur.code} onPress={() => setSetting('currency', cur.code)} />
        ))}
      </ScrollView>
      <T v="caption" faint style={{ marginTop: 8 }}>
        {t('settings.currencyHint')}
      </T>

      <SectionHeader title={t('settings.remindersMsg')} />
      <Card>
        <T v="caption" muted style={{ marginBottom: 6 }}>
          {t('settings.yourName')}
        </T>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => setSetting('userName', name.trim())}
          placeholder={t('contact.namePlaceholder')}
          placeholderTextColor={c.textFaint}
          style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 46, color: c.text, fontSize: 15, textAlign: isRTL() ? 'right' : 'left' }}
        />
        <T v="caption" muted style={{ marginTop: 14, marginBottom: 6 }}>
          {t('settings.defaultTone')}
        </T>
        <Segmented<Tone>
          value={settings.tone}
          onChange={(v) => setSetting('tone', v)}
          options={[
            { value: 'casual', label: t('tone.casual') },
            { value: 'friendly', label: t('tone.friendly') },
            { value: 'formal', label: t('tone.formal') },
          ]}
        />
      </Card>

      <SectionHeader title={t('settings.backup')} />
      <Card padded={false}>
        <Row icon="cloud-download-outline" title={t('settings.exportJson')} sub={t('settings.exportJsonSub')} onPress={() => run(exportJson)} />
        {divider}
        <Row icon="grid-outline" title={t('settings.exportCsv')} sub={t('settings.exportCsvSub')} onPress={() => run(exportCsv)} />
        {divider}
        <Row icon="receipt-outline" title={t('settings.exportExpenses')} sub={t('settings.exportCsvSub')} onPress={() => run(exportExpensesCsv)} />
        {divider}
        <Row icon="cloud-upload-outline" title={t('settings.restore')} sub={t('settings.restoreSub')} onPress={restore} />
      </Card>
      {busy && <ActivityIndicator color={c.primary} style={{ marginTop: 12 }} />}

      <SectionHeader title={t('tgbackup.title')} />
      <Card>
        <T v="caption" muted style={{ marginBottom: 10, lineHeight: 18 }}>
          {t('tgbackup.intro')}
        </T>
        <TextInput
          value={tgToken}
          onChangeText={setTgToken}
          onEndEditing={() => setSetting('backupToken', tgToken.trim())}
          placeholder={t('tgbackup.token')}
          placeholderTextColor={c.textFaint}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 46, color: c.text, fontSize: 15 }}
        />
        <TextInput
          value={tgChat}
          onChangeText={setTgChat}
          onEndEditing={() => setSetting('backupChatId', tgChat.trim())}
          placeholder={t('tgbackup.chatId')}
          placeholderTextColor={c.textFaint}
          keyboardType="number-pad"
          style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, height: 46, color: c.text, fontSize: 15, marginTop: 8 }}
        />
        <T v="caption" muted style={{ marginTop: 14, marginBottom: 6 }}>
          {t('tgbackup.every')}
        </T>
        <Segmented<'off' | 'daily' | 'weekly'>
          value={settings.backupEvery}
          onChange={(v) => {
            setSetting('backupToken', tgToken.trim());
            setSetting('backupChatId', tgChat.trim());
            setSetting('backupEvery', v);
          }}
          options={[
            { value: 'off', label: t('tgbackup.off') },
            { value: 'daily', label: t('tgbackup.daily') },
            { value: 'weekly', label: t('tgbackup.weekly') },
          ]}
        />
        <T v="caption" faint style={{ marginTop: 10 }}>
          {settings.lastBackupAt ? t('tgbackup.last', { date: `${formatDate(settings.lastBackupAt)} ${formatTime(settings.lastBackupAt)}` }) : t('tgbackup.never')}
        </T>
        <Button title={t('tgbackup.sendNow')} icon="paper-plane-outline" kind="soft" onPress={sendTelegramNow} disabled={!tgToken.trim() || !tgChat.trim() || busy} style={{ marginTop: 12 }} />
      </Card>

      <SectionHeader title={t('settings.privacy')} />
      <Card padded={false}>
        <Row icon="lock-closed-outline" title={t('settings.onDevice')} sub={t('settings.onDeviceSub', { p: peopleCount, e: entryCount, x: expenseCount })} />
        {divider}
        <Row icon="trash-outline" title={t('settings.eraseAll')} danger onPress={wipe} />
      </Card>

      <T v="caption" faint style={{ textAlign: 'center', marginTop: 24 }}>
        Ledgerly v{Constants.expoConfig?.version ?? '1.2.0'}
      </T>
    </ScrollView>
  );
}
