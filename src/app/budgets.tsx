import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { Card, ProgressBar, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import { budgetUsage, monthKey, monthTotals } from '@/lib/wallet';
import { CATEGORIES, CATEGORY_META } from '@/lib/walletTypes';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

export default function Budgets() {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const { budgets, expenses } = useMoney();
  const setBudget = useMoney((s) => s.setBudget);
  const [now] = useState(() => Date.now());
  const totals = monthTotals(expenses, monthKey(now));
  const usage = new Map(budgetUsage(budgets, totals).map((u) => [u.key, u]));
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(budgets).map(([k, v]) => [k, plainAmount(v)])));

  const commit = (key: string) => setBudget(key, toMinor(evaluateLive(draft[key] ?? '') ?? 0));

  const row = (key: string, label: string, icon: IconName, color: string, spent: number) => {
    const u = usage.get(key);
    return (
      <View key={key} style={{ padding: 14, borderTopWidth: key === 'all' ? 0 : 0.5, borderTopColor: c.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={17} color={color} />
          </View>
          <View style={{ flex: 1, marginStart: 12 }}>
            <T v="label">{label}</T>
            <T v="caption" muted>
              {t('budget.spentThisMonth', { amount: formatMoney(spent, currency) })}
            </T>
          </View>
          <TextInput
            value={draft[key] ?? ''}
            onChangeText={(v) => setDraft((d) => ({ ...d, [key]: v.replace(',', '.') }))}
            onEndEditing={() => commit(key)}
            placeholder={t('budget.noLimit')}
            placeholderTextColor={c.textFaint}
            keyboardType="decimal-pad"
            style={{ width: 110, height: 40, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, color: c.text, textAlign: 'center', fontWeight: '700', fontSize: 15 }}
          />
        </View>
        {u && (
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={u.ratio} color={u.state === 'over' ? c.owe : u.state === 'near' ? c.amber : color} height={5} />
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <T muted style={{ marginBottom: 14 }}>
        {t('budget.intro')}
      </T>
      <Card padded={false}>{row('all', t('budget.overall'), 'wallet-outline', c.primary, totals.total)}</Card>
      <Card padded={false} style={{ marginTop: 14 }}>
        {CATEGORIES.map((k) => row(k, t(`cat.${k}`), CATEGORY_META[k].icon as IconName, CATEGORY_META[k].color, totals.byCategory.get(k) ?? 0))}
      </Card>
    </ScrollView>
  );
}
