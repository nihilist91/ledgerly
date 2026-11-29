import { Alert } from 'react-native';
import type { TKey, TParams } from '@/i18n/core';
import { haptic } from './haptics';
import { formatMoney } from './money';
import type { BudgetUse } from './wallet';
import type { Category } from './walletTypes';

type Tr = (key: TKey, params?: TParams) => string;

/** Shows a one-time warning when an expense pushes a budget past 80% or 100%. */
export function budgetWarning(crossed: BudgetUse[], t: Tr, currency: string) {
  if (!crossed.length) return;
  const b = crossed[0];
  const label = b.key === 'all' ? t('budget.overall') : t(`cat.${b.key as Category}`);
  haptic.warn();
  Alert.alert(
    b.state === 'over' ? t('budget.overTitle', { name: label }) : t('budget.nearTitle', { name: label }),
    t('budget.status', { spent: formatMoney(b.spent, currency), limit: formatMoney(b.limit, currency), pct: Math.round(b.ratio * 100) }),
  );
}

