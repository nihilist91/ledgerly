import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { authenticate } from '@/lib/appLock';
import { haptic } from '@/lib/haptics';
import { useT } from '@/i18n/useT';
import { useLedger } from '@/store/useLedger';
import { useTheme } from '@/theme';
import { Button, T } from './ui';

/** Leaving the app for less than this (contact picker, share sheet, WhatsApp) doesn't re-prompt. */
const GRACE_MS = 30_000;

/**
 * Keeps the navigation tree mounted and draws a lock screen on top.
 * The cover also appears as soon as the app goes to the background, so the Android recents thumbnail shows no amounts.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const c = useTheme();
  const t = useT();
  const enabled = useLedger((s) => s.settings.appLock);
  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const leftAt = useRef<number | null>(null);
  const authing = useRef(false);

  const unlock = useCallback(async () => {
    if (authing.current) return;
    authing.current = true;
    const ok = await authenticate(t('lock.prompt'));
    authing.current = false;
    if (ok) {
      haptic.success();
      setLocked(false);
    }
  }, [t]);

  // Prompt right away on cold start.
  useEffect(() => {
    if (!useLedger.getState().settings.appLock) return;
    authing.current = true;
    authenticate(t('lock.prompt')).then((ok) => {
      authing.current = false;
      if (ok) setLocked(false);
    });
    // Only on cold start; `t` is just the prompt text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (!useLedger.getState().settings.appLock || authing.current) return;
      if (state === 'background') {
        leftAt.current = Date.now();
        setCovered(true);
      } else if (state === 'active') {
        const away = leftAt.current ? Date.now() - leftAt.current : 0;
        leftAt.current = null;
        setCovered(false);
        if (away > GRACE_MS) {
          setLocked(true);
          unlock();
        }
      }
    });
    return () => sub.remove();
  }, [unlock]);

  const show = enabled && (locked || covered);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {show && (
        <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }]}>
          <View style={{ width: 84, height: 84, borderRadius: 28, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="lock-closed" size={38} color={c.primary} />
          </View>
          <T v="title" style={{ marginTop: 20, fontSize: 24 }}>
            {t('lock.title')}
          </T>
          <T muted style={{ marginTop: 6, textAlign: 'center' }}>
            {t('lock.body')}
          </T>
          {locked && <Button title={t('lock.unlock')} icon="finger-print" onPress={unlock} style={{ marginTop: 28, alignSelf: 'stretch' }} />}
        </Animated.View>
      )}
    </View>
  );
}
