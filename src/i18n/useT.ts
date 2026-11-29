import { useMemo } from 'react';
import { useLedger } from '@/store/useLedger';
import { t, type TKey, type TParams } from './core';

/** Subscribes the component to language changes; returns a translator whose identity changes with the language. */
export function useT() {
  const lang = useLedger((s) => s.settings.lang);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (key: TKey, params?: TParams) => t(key, params), [lang]);
}

export { t };
