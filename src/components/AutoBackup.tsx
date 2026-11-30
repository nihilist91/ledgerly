import { useEffect } from 'react';
import { AppState } from 'react-native';
import { maybeAutoBackup } from '@/lib/telegramBackup';

/** Runs the Telegram auto-backup a few seconds after launch and whenever the app comes back to the foreground. */
export function AutoBackup() {
  useEffect(() => {
    const first = setTimeout(() => maybeAutoBackup().catch(() => {}), 4000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') maybeAutoBackup().catch(() => {});
    });
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, []);
  return null;
}
