import { useEffect } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { useLedger } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { widgetData } from '@/widget/data';
import { LedgerlyWidget } from '@/widget/LedgerlyWidget';
import { WIDGET_NAME } from '@/widget/taskHandler';

/** Redraws the home-screen widget whenever the numbers or the shopping list change. */
export function WidgetSync() {
  const expenses = useMoney((s) => s.expenses);
  const shopping = useMoney((s) => s.shopping);
  const incomes = useMoney((s) => s.incomes);
  const receipts = useMoney((s) => s.incomeReceipts);
  const bills = useMoney((s) => s.bills);
  const darts = useMoney((s) => s.darts);
  const lang = useLedger((s) => s.settings.lang);
  const currency = useLedger((s) => s.settings.currency);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const timer = setTimeout(() => {
      requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <LedgerlyWidget d={widgetData()} />, widgetNotFound: () => {} }).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [expenses, shopping, incomes, receipts, bills, darts, lang, currency]);

  return null;
}
