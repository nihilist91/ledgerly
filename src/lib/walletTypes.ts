export const CATEGORIES = ['food', 'transport', 'cafe', 'bills', 'phone', 'health', 'home', 'family', 'clothes', 'fun', 'debt', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { icon: string; color: string }> = {
  food: { icon: 'basket-outline', color: '#12A27A' },
  transport: { icon: 'car-outline', color: '#2D9CDB' },
  cafe: { icon: 'cafe-outline', color: '#8D6E63' },
  bills: { icon: 'flash-outline', color: '#D9A21B' },
  phone: { icon: 'phone-portrait-outline', color: '#5B6CF0' },
  health: { icon: 'medkit-outline', color: '#EF476F' },
  home: { icon: 'home-outline', color: '#3BA99C' },
  family: { icon: 'heart-outline', color: '#E8735A' },
  clothes: { icon: 'shirt-outline', color: '#9B5DE5' },
  fun: { icon: 'game-controller-outline', color: '#F08A24' },
  debt: { icon: 'swap-horizontal-outline', color: '#C2553A' },
  other: { icon: 'ellipsis-horizontal-circle-outline', color: '#7A8794' },
};

/** Marker name for the "money that left the wallet but wasn't logged" row created when a souk trip ends. */
export const UNLOGGED = '__unlogged__';

export interface Expense {
  id: string;
  name: string;
  amount: number; // minor units
  category: Category;
  date: number;
  tripId: string | null;
  billId: string | null;
  period: string | null; // 'YYYY-MM' for bill payments
  dartId: string | null; // set when this expense is a Dart contribution
  regularId?: string | null; // set when this expense is a payment of a Regular (match, office breakfast…)
  accountId?: string | null; // account it was paid from
  qty: string | null; // "2 kg", "3", "1 L"
  note: string | null;
  createdAt: number;
}

export interface Trip {
  id: string;
  startedAt: number;
  endedAt: number | null;
  cashStart: number | null;
  cashEnd: number | null;
  note: string | null;
  accountId?: string | null; // where the trip's spending comes from (usually Cash)
}

export interface ShoppingItem {
  id: string;
  name: string;
  qty: string | null;
  done: boolean;
  createdAt: number;
  doneAt: number | null;
}

export interface Bill {
  id: string;
  name: string;
  amount: number; // usual amount (pre-fills the pay screen)
  dueDay: number; // 1-28
  category: Category;
  active: boolean;
  createdAt: number;
  /** 1 = monthly, 2 = every two months… */
  everyMonths: number;
  /** A 'YYYY-MM' in which the bill is due (for everyMonths > 1). */
  anchorMonth: string | null;
}

export interface Income {
  id: string;
  name: string;
  amount: number; // usual amount
  everyMonths: number;
  day: number; // day of month it usually arrives
  anchorMonth: string | null; // a month in which it arrives (for everyMonths > 1)
  active: boolean;
  createdAt: number;
}

export interface IncomeReceipt {
  id: string;
  incomeId: string;
  period: string; // 'YYYY-MM'
  amount: number;
  date: number;
  accountId?: string | null; // account it arrived in
}

export const ACCOUNT_KINDS = ['bank', 'savings', 'cash', 'other'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];
export const ACCOUNT_ICON: Record<AccountKind, string> = { bank: 'business-outline', savings: 'shield-checkmark-outline', cash: 'cash-outline', other: 'card-outline' };

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  color: string;
  /** Balance at openingDate; everything logged on the account is added to it. */
  opening: number;
  openingDate: number;
  archived: boolean;
  createdAt: number;
}

/** Money moving between accounts (transfer, ATM withdrawal) or a correction to match the real balance. */
export interface AccountMove {
  id: string;
  kind: 'transfer' | 'adjust';
  fromId: string | null;
  toId: string | null;
  amount: number;
  note: string | null;
  date: number;
  createdAt: number;
}

/** Dart / tontine: a rotating savings circle. */
export interface Dart {
  id: string;
  name: string;
  contribution: number; // per round
  everyMonths: number;
  members: number;
  payout: number; // what the person whose turn it is receives
  received: boolean; // I already got my payout
  payoutDate: number | null; // when I got / will get it
  firstDue: number; // date of the next contribution when the Dart was set up
  paymentsAtSetup: number; // contributions still to make when set up
  active: boolean;
  createdAt: number;
}

export interface Jar {
  id: string;
  name: string;
  target: number;
  color: string;
  createdAt: number;
}

export interface JarMove {
  id: string;
  jarId: string;
  amount: number; // + deposit, − withdrawal
  note: string | null;
  date: number;
  accountId?: string | null; // account the money came from / went back to
}

/** key = category or 'all' */
export type Budgets = Record<string, number>;

/** Something you pay for again and again: per time (football pitch 6 DH) or a shared pot you top up (office breakfast 100 DH). */
export type RegularKind = 'each' | 'pot';
export interface Regular {
  id: string;
  name: string;
  amount: number; // usual amount, minor units
  category: Category;
  kind: RegularKind;
  icon: string;
  accountId: string | null; // usual account
  active: boolean;
  createdAt: number;
}
export const REGULAR_ICONS = ['football-outline', 'cafe-outline', 'restaurant-outline', 'basketball-outline', 'barbell-outline', 'water-outline', 'car-outline', 'cut-outline', 'people-outline', 'gift-outline', 'game-controller-outline', 'cash-outline'] as const;
