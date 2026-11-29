import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountSheet } from '@/components/Sheets';
import { Card, IconButton, PressableScale, ProgressBar, SectionHeader, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { budgetWarning } from '@/lib/budgetAlert';
import { formatDate, formatMonth } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { billStatus, budgetUsage, lastMonths, monthKey, monthTotals, shiftMonth, type BillStatus } from '@/lib/wallet';
import { CATEGORY_META, UNLOGGED, type Bill, type Category } from '@/lib/walletTypes';
import { useCurrency } from '@/store/useLedger';
import { jarBalance, useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';

function CatIcon({ cat, size = 34 }: { cat: Category; size?: number }) {
  const meta = CATEGORY_META[cat];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: meta.color + '22', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={meta.icon as IconName} size={size * 0.5} color={meta.color} />
    </View>
  );
}

export default function Wallet() {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const { expenses, bills, budgets, jars, jarMoves } = useMoney();
  const payBill = useMoney((s) => s.payBill);
  const removeExpense = useMoney((s) => s.removeExpense);
  const [now] = useState(() => Date.now());
  const thisMonth = monthKey(now);
  const [month, setMonth] = useState(thisMonth);
  const [paying, setPaying] = useState<Bill | null>(null);

  const totals = useMemo(() => monthTotals(expenses, month), [expenses, month]);
  const history = useMemo(() => lastMonths(expenses, 6, thisMonth), [expenses, thisMonth]);
  const maxMonth = Math.max(1, ...history.map((h) => h.total));
  const usage = useMemo(() => budgetUsage(budgets, totals), [budgets, totals]);
  const overall = usage.find((u) => u.key === 'all');
  const cats = [...totals.byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month && !e.tripId);
  const tripsThisMonth = new Set(expenses.filter((e) => e.tripId && monthKey(e.date) === month).map((e) => e.tripId)).size;
  const statuses: BillStatus[] = bills.filter((b) => b.active).map((b) => billStatus(b, expenses, now));
  const prev = monthTotals(expenses, shiftMonth(month, -1)).total;
  const delta = prev ? (totals.total - prev) / prev : null;


  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 120 }}>
        <T v="title">{t('wallet.title')}</T>

        {/* Month switcher */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <IconButton icon="chevron-back" label="‹" onPress={() => setMonth(shiftMonth(month, -1))} size={18} />
          <T v="label">{formatMonth(month)}</T>
          <IconButton icon="chevron-forward" label="›" onPress={() => month < thisMonth && setMonth(shiftMonth(month, 1))} size={18} color={month < thisMonth ? c.text : c.textFaint} />
        </View>

        {/* Month total + 6-month bars */}
        <Animated.View entering={FadeInDown.duration(350)}>
          <Card style={{ marginTop: 12, borderRadius: radius.xl, padding: 20 }}>
            <T v="caption" muted>
              {t('wallet.spentIn', { month: formatMonth(month) })}
            </T>
            <T v="display" style={{ marginTop: 2 }}>
              {formatMoney(totals.total, currency)}
            </T>
            <T v="caption" muted>
              {t('wallet.soukShare', { amount: formatMoney(totals.souk, currency), n: tripsThisMonth })}
              {delta !== null ? ` · ${delta >= 0 ? '▲' : '▼'} ${Math.round(Math.abs(delta) * 100)}% ${t('wallet.vsLast')}` : ''}
            </T>
            {overall && (
              <View style={{ marginTop: 14 }}>
                <ProgressBar value={overall.ratio} color={overall.state === 'over' ? c.owe : overall.state === 'near' ? c.amber : c.owed} height={8} />
                <T v="caption" color={overall.state === 'over' ? c.owe : c.textMuted} style={{ marginTop: 6 }}>
                  {overall.state === 'over'
                    ? t('wallet.overBudget', { amount: formatMoney(overall.spent - overall.limit, currency) })
                    : t('wallet.budgetLeft', { amount: formatMoney(overall.limit - overall.spent, currency), limit: formatMoney(overall.limit, currency) })}
                </T>
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 8, marginTop: 18 }}>
              {history.map((h) => {
                const sel = h.key === month;
                return (
                  <PressableScale key={h.key} onPress={() => setMonth(h.key)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                    <View style={{ width: '70%', height: Math.max(4, (h.total / maxMonth) * 70), borderRadius: 6, backgroundColor: sel ? c.primary : c.primarySoft }} />
                    <T v="caption" color={sel ? c.primary : c.textFaint} style={{ marginTop: 4, fontSize: 11 }}>
                      {formatMonth(h.key, true)}
                    </T>
                  </PressableScale>
                );
              })}
            </View>
          </Card>
        </Animated.View>

        {/* Categories & budgets */}
        <SectionHeader title={t('wallet.categories')} action={t('budget.title')} onAction={() => router.push('/budgets')} />
        {cats.length === 0 ? (
          <Card>
            <T muted style={{ textAlign: 'center' }}>
              {t('wallet.noSpending')}
            </T>
          </Card>
        ) : (
          <Card padded={false}>
            {cats.map(([cat, amt], i) => {
              const u = usage.find((x) => x.key === cat);
              return (
                <PressableScale key={cat} onPress={() => router.push({ pathname: '/expense', params: { category: cat } })} style={{ padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <CatIcon cat={cat} />
                    <T v="label" style={{ flex: 1, marginStart: 12 }}>
                      {t(`cat.${cat}`)}
                    </T>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="money" style={{ fontSize: 15 }}>
                        {formatMoney(amt, currency)}
                      </T>
                      <T v="caption" faint>
                        {u ? `/ ${formatMoney(u.limit, currency)}` : `${Math.round((amt / Math.max(1, totals.total)) * 100)}%`}
                      </T>
                    </View>
                  </View>
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar
                      value={u ? u.ratio : amt / Math.max(1, totals.total)}
                      color={u ? (u.state === 'over' ? c.owe : u.state === 'near' ? c.amber : CATEGORY_META[cat].color) : CATEGORY_META[cat].color}
                      height={4}
                    />
                  </View>
                </PressableScale>
              );
            })}
          </Card>
        )}

        {/* Bills */}
        <SectionHeader title={t('bills.title')} action={t('common.addShort')} onAction={() => router.push('/bill')} />
        {statuses.length === 0 ? (
          <PressableScale onPress={() => router.push('/bill')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="flash-outline" size={20} color={c.amber} />
              <T muted style={{ marginStart: 10, flex: 1 }}>
                {t('bills.empty')}
              </T>
            </Card>
          </PressableScale>
        ) : (
          <Card padded={false}>
            {statuses.map((s, i) => {
              const color = s.paid ? c.owed : s.daysLeft < 0 ? c.owe : s.daysLeft <= 3 ? c.amber : c.textMuted;
              const label = s.paid
                ? t('bills.paidOn', { date: formatDate(s.paid.date), amount: formatMoney(s.paid.amount, currency) })
                : s.daysLeft < 0
                  ? t('bills.overdue', { n: -s.daysLeft })
                  : s.daysLeft === 0
                    ? t('due.today')
                    : t('bills.dueIn', { n: s.daysLeft, date: formatDate(s.due) });
              return (
                <PressableScale
                  key={s.bill.id}
                  onPress={() => router.push({ pathname: '/bill', params: { id: s.bill.id } })}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <CatIcon cat={s.bill.category} />
                  <View style={{ flex: 1, marginStart: 12 }}>
                    <T v="label">{s.bill.name}</T>
                    <T v="caption" color={color} style={{ fontWeight: '600' }}>
                      {label}
                    </T>
                  </View>
                  {s.paid ? (
                    <PressableScale
                      onPress={() =>
                        Alert.alert(t('bills.undoTitle'), s.bill.name, [
                          { text: t('common.cancel'), style: 'cancel' },
                          { text: t('common.undo'), style: 'destructive', onPress: () => removeExpense(s.paid!.id) },
                        ])
                      }
                    >
                      <Ionicons name="checkmark-circle" size={28} color={c.owed} />
                    </PressableScale>
                  ) : (
                    <PressableScale onPress={() => setPaying(s.bill)} style={{ paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <T v="caption" color={c.onPrimary} style={{ fontWeight: '700' }}>
                        {t('bills.pay')}
                      </T>
                    </PressableScale>
                  )}
                </PressableScale>
              );
            })}
          </Card>
        )}

        {/* Savings jars */}
        <SectionHeader title={t('jars.title')} action={t('jars.new')} onAction={() => router.push('/jar-form')} />
        {jars.length === 0 ? (
          <PressableScale onPress={() => router.push('/jar-form')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="trophy-outline" size={20} color={c.primary} />
              <T muted style={{ marginStart: 10, flex: 1 }}>
                {t('jars.empty')}
              </T>
            </Card>
          </PressableScale>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {jars.map((j) => {
              const bal = jarBalance(jarMoves, j.id);
              const ratio = j.target ? bal / j.target : 0;
              return (
                <PressableScale
                  key={j.id}
                  onPress={() => router.push({ pathname: '/jar/[id]', params: { id: j.id } })}
                  style={{ width: 170, padding: 14, borderRadius: radius.lg, backgroundColor: j.color + (c.dark ? '26' : '18') }}
                >
                  <Ionicons name="trophy" size={20} color={j.color} />
                  <T v="label" style={{ marginTop: 8 }} numberOfLines={1}>
                    {j.name}
                  </T>
                  <T v="money" color={j.color} style={{ marginTop: 2 }}>
                    {formatMoney(bal, currency)}
                  </T>
                  <T v="caption" muted style={{ marginBottom: 8 }}>
                    {t('jars.of', { amount: formatMoney(j.target, currency) })}
                  </T>
                  <ProgressBar value={ratio} color={j.color} track={c.surface} />
                </PressableScale>
              );
            })}
          </ScrollView>
        )}

        {/* Expenses list */}
        <SectionHeader title={t('wallet.expenses')} />
        {monthExpenses.length === 0 ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 12 }}>
            {t('wallet.noExpenses')}
          </T>
        ) : (
          <Card padded={false}>
            {monthExpenses.slice(0, 40).map((e, i) => (
              <PressableScale
                key={e.id}
                onPress={() => router.push({ pathname: '/expense', params: { id: e.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
              >
                <CatIcon cat={e.category} size={32} />
                <View style={{ flex: 1, marginStart: 12 }}>
                  <T v="label" numberOfLines={1}>
                    {e.name === UNLOGGED ? t('trip.unlogged') : e.name}
                  </T>
                  <T v="caption" muted>
                    {formatDate(e.date)}
                    {e.billId ? ` · ${t('bills.title')}` : ''}
                  </T>
                </View>
                <T v="money" style={{ fontSize: 15 }}>
                  −{formatMoney(e.amount, currency)}
                </T>
              </PressableScale>
            ))}
          </Card>
        )}
        <T v="caption" faint style={{ marginTop: 8 }}>
          {t('wallet.soukHint')}
        </T>
      </ScrollView>

      {/* FAB: quick expense */}
      <PressableScale
        accessibilityLabel={t('expense.new')}
        onPress={() => {
          haptic.medium();
          router.push('/expense');
        }}
        style={{
          position: 'absolute',
          end: 20,
          bottom: 24,
          width: 62,
          height: 62,
          borderRadius: radius.xl,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 8,
        }}
      >
        <Ionicons name="add" size={30} color={c.onPrimary} />
      </PressableScale>

      {paying && (
        <AmountSheet
          visible
          title={t('bills.payTitle', { name: paying.name })}
          subtitle={formatMonth(thisMonth)}
          initial={paying.amount || undefined}
          confirmLabel={t('bills.markPaid')}
          accent={c.owed}
          onConfirm={(amt) => {
            const crossed = payBill(paying, amt, thisMonth);
            setPaying(null);
            haptic.success();
            budgetWarning(crossed, t, currency);
          }}
          onClose={() => setPaying(null)}
        />
      )}
    </View>
  );
}
