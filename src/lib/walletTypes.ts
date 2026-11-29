export const CATEGORIES = ['food', 'transport', 'cafe', 'bills', 'phone', 'health', 'home', 'family', 'clothes', 'fun', 'other'] as const;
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
}

/** key = category or 'all' */
export type Budgets = Record<string, number>;
