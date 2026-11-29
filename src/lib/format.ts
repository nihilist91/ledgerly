import { getLang, t } from '@/i18n/core';
import { DAY, startOfDay } from './ledger';

const MONTHS: Record<string, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'],
};
const MONTHS_LONG: Record<string, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  ar: MONTHS.ar,
};

export function formatDate(ts: number, withYear?: boolean): string {
  const d = new Date(ts);
  const showYear = withYear ?? d.getFullYear() !== new Date().getFullYear();
  const m = MONTHS[getLang()] ?? MONTHS.en;
  return `${d.getDate()} ${m[d.getMonth()]}${showYear ? ' ' + d.getFullYear() : ''}`;
}

/** "2026-11" → "November 2026" (localized) */
export function formatMonth(key: string, short = false): string {
  const [y, mo] = key.split('-').map(Number);
  const list = (short ? MONTHS : MONTHS_LONG)[getLang()] ?? MONTHS_LONG.en;
  const name = list[mo - 1];
  return short ? name : `${getLang() === 'en' ? name : name.charAt(0).toUpperCase() + name.slice(1)} ${y}`;
}

export function formatTime(ts: number) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function relativeDay(ts: number, now = Date.now()): string {
  const diff = Math.round((startOfDay(ts) - startOfDay(now)) / DAY);
  if (diff === 0) return t('date.today');
  if (diff === -1) return t('date.yesterday');
  if (diff === 1) return t('date.tomorrow');
  if (diff < 0 && diff > -7) return t('date.daysAgo', { n: -diff });
  if (diff > 0 && diff < 7) return t('date.inDays', { n: diff });
  return formatDate(ts);
}

export function dueLabel(due: number, now = Date.now()): string {
  const diff = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
  if (diff < 0) return t('due.overdue', { n: -diff });
  if (diff === 0) return t('due.today');
  if (diff === 1) return t('due.tomorrow');
  if (diff < 14) return t('due.inDays', { n: diff });
  return t('due.on', { date: formatDate(due) });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export const AVATAR_COLORS = ['#5B6CF0', '#12A27A', '#E8735A', '#D9A21B', '#9B5DE5', '#2D9CDB', '#EF476F', '#3BA99C', '#8D6E63', '#F08A24'];

export function colorForName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
