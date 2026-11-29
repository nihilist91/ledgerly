import { I18nManager } from 'react-native';
import type { Lang } from '@/lib/types';
import { ar } from './ar';
import { en, type TKey } from './en';
import { fr } from './fr';

export type { TKey };
export type TParams = Record<string, string | number>;

const DICTS: Record<Lang, Record<TKey, string>> = { en, fr, ar };

let current: Lang = 'en';

/** Called by the store whenever the language setting is loaded or changed. */
export function setLang(l: Lang) {
  current = l;
}
export const getLang = () => current;

export function t(key: TKey, params?: TParams): string {
  let s = DICTS[current][key] ?? en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const isRTL = () => I18nManager.isRTL;
export const wantsRTL = (l: Lang) => l === 'ar';

/** Schedules the layout direction for the next app start. Returns true if a reload is needed. */
export function applyDirection(l: Lang): boolean {
  const rtl = wantsRTL(l);
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return true;
}
