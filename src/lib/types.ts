/** Money I lent ("Owed to Me") or money I borrowed ("I Owe"). */
export type Direction = 'lent' | 'borrowed';

/** loan = original debt, payment = (partial) repayment against a loan, note = free text in the ledger. */
export type EntryKind = 'loan' | 'payment' | 'note';

export type LoanStatus = 'active' | 'partial' | 'settled';

export interface Person {
  id: string;
  name: string;
  phone: string | null;
  avatarUri: string | null;
  color: string;
  createdAt: number;
}

export interface Entry {
  id: string;
  personId: string;
  kind: EntryKind;
  /** For loans: the direction. For payments: inherited from the parent loan. Null for notes. */
  direction: Direction | null;
  /** Integer minor units (cents). 0 for notes. */
  amount: number;
  note: string | null;
  /** Epoch ms – when it happened. */
  date: number;
  /** Epoch ms – loans only. */
  dueDate: number | null;
  /** Payments only – the loan this repays. */
  loanId: string | null;
  createdAt: number;
  /** Account the money left from / arrived in (optional). */
  accountId?: string | null;
}

export interface LoanView extends Entry {
  kind: 'loan';
  direction: Direction;
  paid: number;
  remaining: number;
  status: LoanStatus;
  settledAt: number | null;
  payments: Entry[];
  overdue: boolean;
}

export interface Karma {
  score: number; // 0..100
  tier: 'gold' | 'reliable' | 'getting' | 'slow';
  emoji: string;
  avgDays: number | null;
  onTimeRate: number | null;
  streak: number;
  settledCount: number;
  overdueCount: number;
}

export interface PersonSummary {
  person: Person;
  owedToMe: number;
  iOwe: number;
  net: number;
  activeLoans: LoanView[];
  lastActivity: number;
  karma: Karma | null;
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type Tone = 'casual' | 'friendly' | 'formal';
export type Lang = 'en' | 'fr' | 'ar';

export interface Settings {
  theme: ThemeMode;
  currency: string;
  haptics: boolean;
  userName: string;
  tone: Tone;
  lang: Lang;
  /** Local due-date / overdue notifications. */
  notifications: boolean;
  /** Hour of day (0-23) reminders fire. */
  notifyHour: number;
  /** Require biometrics / device PIN to open the app. */
  appLock: boolean;
  /** Auto-backup to a Telegram bot chat. The token never leaves the phone except to call Telegram. */
  backupToken: string;
  backupChatId: string;
  backupEvery: 'off' | 'daily' | 'weekly';
  lastBackupAt: number;
  /** Account pre-selected when logging money. */
  defaultAccountId: string;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  currency: 'MAD',
  haptics: true,
  userName: '',
  tone: 'friendly',
  lang: 'en',
  notifications: true,
  notifyHour: 9,
  appLock: false,
  backupToken: '',
  backupChatId: '',
  backupEvery: 'off',
  lastBackupAt: 0,
  defaultAccountId: '',
};
