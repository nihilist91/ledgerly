import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
import { billStatus, budgetUsage, dartStatus, incomeStatus, lastMonths, monthIncome, monthKey, monthTotals, shiftMonth, type BillStatus, type IncomeStatus, type DartStatus } from '@/lib/wallet';
import { CATEGORY_META, UNLOGGED, type Category } from '@/lib/walletTypes';
import { AccountsStrip } from '@/components/AccountsStrip';
import { RegularsSection } from '@/components/RegularsSection';
import { useDefaultAccountId } from '@/store/useAccounts';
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
  const { expenses, bills, budgets, jars, jarMoves, incomes, incomeReceipts, darts } = useMoney();
  const payBill = useMoney((s) => s.payBill);
  const receiveIncome = useMoney((s) => s.receiveIncome);
  const removeReceipt = useMoney((s) => s.removeReceipt);
  const payDart = useMoney((s) => s.payDart);
  const removeExpense = useMoney((s) => s.removeExpense);
  const [now] = useState(() => Date.now());
  const thisMonth = monthKey(now);
  const [month, setMonth] = useState(thisMonth);
  const [paying, setPaying] = useState<BillStatus | null>(null);
  const [receiving, setReceiving] = useState<IncomeStatus | null>(null);
  const [payingDart, setPayingDart] = useState<DartStatus | null>(null);
  const defaultAccount = useDefaultAccountId();
  // Opened from a bill notification's "Paid" button for a bill without a fixed amount.
  const { pay } = useLocalSearchParams<{ pay?: string }>();
  useEffect(() => {
    if (!pay) return;
    const bill = bills.find((b) => b.id === pay);
    const timer = setTimeout(() => {
      if (bill) setPaying(billStatus(bill, expenses, Date.now()));
      router.setParams({ pay: undefined });
    }, 250);
    return () => clearTimeout(timer);
  }, [pay, bills, expenses]);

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
  const income = useMemo(() => monthIncome(incomes, incomeReceipts, month), [incomes, incomeReceipts, month]);
  const incomeBase = month === thisMonth ? Math.max(income.received, income.expected) : income.received;
  const leftThisMonth = incomeBase - totals.total;
  const incomeRows: IncomeStatus[] = incomes.filter((i) => i.active).map((i) => incomeStatus(i, incomeReceipts, now));
  const dartRows: DartStatus[] = darts.filter((d) => d.active).map((d) => dartStatus(d, expenses));


  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 18, paddingBottom: 120 }}>
        <T v="title">{t('wallet.title')}</T>

        <AccountsStrip />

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
            {(incomes.length > 0 || income.received > 0) && (
              <View style={{ flexDirection: 'row', marginTop: 14, gap: 10 }}>
                <View style={{ flex: 1, padding: 12, borderRadius: radius.md, backgroundColor: c.owedSoft }}>
                  <T v="caption" color={c.owedStrong}>
                    {t('income.thisMonth')}
                  </T>
                  <T v="money" color={c.owedStrong} numberOfLines={1} adjustsFontSizeToFit>
                    {formatMoney(income.received, currency)}
                  </T>
                  {month === thisMonth && income.expected > income.received && (
                    <T v="caption" color={c.owedStrong} style={{ opacity: 0.8 }}>
                      {t('income.ofExpected', { amount: formatMoney(income.expected, currency) })}
                    </T>
                  )}
                </View>
                <View style={{ flex: 1, padding: 12, borderRadius: radius.md, backgroundColor: leftThisMonth < 0 ? c.oweSoft : c.primarySoft }}>
                  <T v="caption" color={leftThisMonth < 0 ? c.oweStrong : c.primary}>
                    {t('income.left')}
                  </T>
                  <T v="money" color={leftThisMonth < 0 ? c.oweStrong : c.primary} numberOfLines={1} adjustsFontSizeToFit>
                    {formatMoney(leftThisMonth, currency)}
                  </T>
                  <T v="caption" color={leftThisMonth < 0 ? c.oweStrong : c.primary} style={{ opacity: 0.8 }}>
                    {t('income.leftHint')}
                  </T>
                </View>
              </View>
            )}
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

        {/* Income */}
        <SectionHeader title={t('income.title')} action={t('common.addShort')} onAction={() => router.push('/income')} />
        {incomeRows.length === 0 ? (
          <PressableScale onPress={() => router.push('/income')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="cash-outline" size={20} color={c.owed} />
              <T muted style={{ marginStart: 10, flex: 1 }}>
                {t('income.empty')}
              </T>
            </Card>
          </PressableScale>
        ) : (
          <Card padded={false}>
            {incomeRows.map((s, i) => {
              const got = !!s.receipt;
              const label = got
                ? t('income.receivedOn', { date: formatDate(s.receipt!.date), amount: formatMoney(s.receipt!.amount, currency) })
                : s.dueThisMonth
                  ? t('income.expectedOn', { date: formatDate(s.expectedDate) })
                  : t('income.nextIn', { month: formatMonth(s.period) });
              return (
                <PressableScale
                  key={s.income.id}
                  onPress={() => router.push({ pathname: '/income', params: { id: s.income.id } })}
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.border }}
                >
                  <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: c.owedSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={s.income.everyMonths > 1 ? 'gift-outline' : 'briefcase-outline'} size={17} color={c.owed} />
                  </View>
                  <View style={{ flex: 1, marginStart: 12 }}>
                    <T v="label">
                      {s.income.name}{' '}
                      <T v="caption" muted>
                        {s.income.everyMonths > 1 ? t('repeat.everyN', { n: s.income.everyMonths }) : t('repeat.monthly')}
                      </T>
                    </T>
                    <T v="caption" color={got ? c.owed : c.textMuted} style={{ fontWeight: '600' }}>
                      {label}
                    </T>
                  </View>
                  {got ? (
                    <PressableScale
                      onPress={() =>
                        Alert.alert(t('income.undoTitle'), s.income.name, [
                          { text: t('common.cancel'), style: 'cancel' },
                          { text: t('common.undo'), style: 'destructive', onPress: () => removeReceipt(s.receipt!.id) },
                        ])
                      }
                    >
                      <Ionicons name="checkmark-circle" size={28} color={c.owed} />
                    </PressableScale>
                  ) : (
                    <PressableScale
                      onPress={() => setReceiving(s)}
                      style={{ paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: c.owed, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <T v="caption" color="#fff" style={{ fontWeight: '700' }}>
                        {t('income.receive')}
                      </T>
                    </PressableScale>
                  )}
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
                    <PressableScale onPress={() => setPaying(s)} style={{ paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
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

        {/* Dart */}
        <SectionHeader title={t('dart.title')} action={t('common.addShort')} onAction={() => router.push('/dart')} />
        {dartRows.length === 0 ? (
          <PressableScale onPress={() => router.push('/dart')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="sync-circle-outline" size={20} color={c.owe} />
              <T muted style={{ marginStart: 10, flex: 1 }}>
                {t('dart.empty')}
              </T>
            </Card>
          </PressableScale>
        ) : (
          dartRows.map((s) => {
            const total = Math.max(1, s.dart.members - 1);
            const done = Math.min(total, total - s.left);
            return (
              <PressableScale key={s.dart.id} onPress={() => router.push({ pathname: '/dart', params: { id: s.dart.id } })}>
                <Card style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.oweSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="sync" size={19} color={c.owe} />
                    </View>
                    <View style={{ flex: 1, marginStart: 12 }}>
                      <T v="label">{s.dart.name}</T>
                      <T v="caption" muted>
                        {s.dart.received ? t('dart.payoutGot', { amount: formatMoney(s.dart.payout, currency) }) : t('dart.payoutComing', { amount: formatMoney(s.dart.payout, currency) })}
                      </T>
                    </View>
                    {!s.done && (
                      <PressableScale
                        onPress={() => setPayingDart(s)}
                        style={{ paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <T v="caption" color={c.onPrimary} style={{ fontWeight: '700' }}>
                          {t('bills.pay')}
                        </T>
                      </PressableScale>
                    )}
                  </View>
                  <View style={{ marginTop: 12 }}>
                    <ProgressBar value={done / total} color={c.owe} />
                  </View>
                  <T v="caption" color={s.done ? c.owed : c.textMuted} style={{ marginTop: 8, fontWeight: '600' }}>
                    {s.done
                      ? t('dart.done')
                      : t('dart.status', {
                          amount: formatMoney(s.dart.contribution, currency),
                          date: formatDate(s.nextDue!),
                          n: s.left,
                          end: formatMonth(monthKey(s.endDate)),
                        })}
                  </T>
                </Card>
              </PressableScale>
            );
          })
        )}

        <RegularsSection />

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
          title={t('bills.payTitle', { name: paying.bill.name })}
          subtitle={formatMonth(paying.period)}
          initial={paying.bill.amount || undefined}
          confirmLabel={t('bills.markPaid')}
          accent={c.owed}
          account={{ initial: defaultAccount, label: t('accounts.paidFrom') }}
          onConfirm={(amt, acc) => {
            const crossed = payBill(paying.bill, amt, paying.period, acc);
            setPaying(null);
            haptic.success();
            budgetWarning(crossed, t, currency);
          }}
          onClose={() => setPaying(null)}
        />
      )}
      {receiving && (
        <AmountSheet
          visible
          title={t('income.receiveTitle', { name: receiving.income.name })}
          subtitle={formatMonth(receiving.period)}
          initial={receiving.income.amount}
          confirmLabel={t('income.markReceived')}
          accent={c.owed}
          account={{ initial: defaultAccount, label: t('accounts.receivedIn') }}
          onConfirm={(amt, acc) => {
            receiveIncome(receiving.income, amt, receiving.period, acc);
            setReceiving(null);
            haptic.success();
          }}
          onClose={() => setReceiving(null)}
        />
      )}
      {payingDart && (
        <AmountSheet
          visible
          title={t('dart.payTitle', { name: payingDart.dart.name })}
          subtitle={t('dart.leftAfter', { n: Math.max(0, payingDart.left - 1) })}
          initial={payingDart.dart.contribution}
          confirmLabel={t('bills.markPaid')}
          accent={c.owe}
          account={{ initial: defaultAccount, label: t('accounts.paidFrom') }}
          onConfirm={(amt, acc) => {
            const crossed = payDart(payingDart.dart, amt, acc);
            setPayingDart(null);
            haptic.success();
            budgetWarning(crossed, t, currency);
          }}
          onClose={() => setPayingDart(null)}
        />
      )}
    </View>
  );
}
