import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isRTL } from '@/i18n/core';
import { useT } from '@/i18n/useT';
import { evaluateLive } from '@/lib/calc';
import { formatDate } from '@/lib/format';
import { formatMoney, plainAmount, toMinor } from '@/lib/money';
import { priceChange, priceHistory, pricePoint } from '@/lib/wallet';
import type { Expense } from '@/lib/walletTypes';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';
import { AccountPicker } from './AccountPicker';
import { AmountKeypad } from './AmountKeypad';
import { Button, T } from './ui';

export function BottomSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: c.overlay }} onPress={onClose} />
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: 18, paddingTop: 10, paddingBottom: insets.bottom + 14, maxHeight: '92%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: 10 }} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Generic "type an amount" sheet with the calculator keypad. */
export function AmountSheet({
  visible,
  title,
  subtitle,
  initial,
  confirmLabel,
  accent,
  allowZero,
  secondary,
  account,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  initial?: number;
  confirmLabel: string;
  accent?: string;
  allowZero?: boolean;
  secondary?: { label: string; onPress: () => void };
  /** Show an account picker (pre-selected with this id). Leave undefined to hide it. */
  account?: { initial: string | null; label: string };
  onConfirm: (minor: number, accountId: string | null) => void;
  onClose: () => void;
}) {
  const currency = useCurrency();
  const [expr, setExpr] = useState(initial ? plainAmount(initial) : '');
  const [accountId, setAccountId] = useState<string | null>(account?.initial ?? null);
  const amount = toMinor(evaluateLive(expr) ?? 0);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <T v="h2" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {subtitle ? (
        <T v="caption" muted style={{ textAlign: 'center', marginTop: 4 }}>
          {subtitle}
        </T>
      ) : null}
      <AmountKeypad value={expr} onChange={setExpr} currency={currency} accent={accent} compact />
      {account && <AccountPicker value={accountId} onChange={setAccountId} label={account.label} />}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        {secondary && <Button title={secondary.label} kind="soft" onPress={secondary.onPress} style={{ flex: 1 }} />}
        <Button title={confirmLabel} icon="checkmark" color={accent} onPress={() => onConfirm(amount, accountId)} disabled={!allowZero && amount <= 0} style={{ flex: 1 }} />
      </View>
    </BottomSheet>
  );
}

/** Log (or edit) one souk purchase: name, quantity, price — with price memory. */
export function PurchaseSheet({
  visible,
  initialName,
  editing,
  onSave,
  onDelete,
  onClose,
}: {
  visible: boolean;
  initialName?: string;
  editing?: Expense;
  onSave: (v: { name: string; qty: string; amount: number }) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const expenses = useMoney((s) => s.expenses);
  const [name, setName] = useState(editing?.name ?? initialName ?? '');
  const [qty, setQty] = useState(editing?.qty ?? '');
  const [expr, setExpr] = useState(editing ? plainAmount(editing.amount) : '');
  const amount = toMinor(evaluateLive(expr) ?? 0);

  const history = name.trim() ? priceHistory(expenses, name, editing?.id) : [];
  const last = history[0];
  const now = pricePoint({ amount, qty: qty || null } as Expense);
  const change = amount > 0 ? priceChange(now, last) : null;
  const input = { backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: 12, height: 46, color: c.text, fontSize: 15, textAlign: (isRTL() ? 'right' : 'left') as 'right' | 'left' };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={name} onChangeText={setName} placeholder={t('trip.itemName')} placeholderTextColor={c.textFaint} style={[input, { flex: 2 }]} autoFocus={!name} />
          <TextInput value={qty} onChangeText={setQty} placeholder={t('trip.qty')} placeholderTextColor={c.textFaint} style={[input, { flex: 1 }]} />
        </View>
        {last && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
            <Ionicons name="time-outline" size={16} color={c.textMuted} />
            <T v="caption" muted style={{ marginStart: 6, flex: 1 }}>
              {t('trip.lastTime', { amount: formatMoney(last.amount, currency), qty: last.qty ?? '', date: formatDate(last.date) })}
              {last.unitPrice !== null ? ` · ${formatMoney(last.unitPrice, currency)}/${last.unit || t('trip.unit')}` : ''}
            </T>
            {change !== null && Math.abs(change) >= 0.02 && (
              <T v="caption" color={change > 0 ? c.owe : c.owed} style={{ fontWeight: '700' }}>
                {change > 0 ? '▲' : '▼'} {Math.round(Math.abs(change) * 100)}%
              </T>
            )}
          </View>
        )}
        <AmountKeypad value={expr} onChange={setExpr} currency={currency} accent={c.owed} compact />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {onDelete && <Button title={t('common.delete')} kind="danger" onPress={onDelete} style={{ flex: 1 }} />}
          <Button
            title={editing ? t('common.save') : t('trip.addItem')}
            icon="checkmark"
            color={c.owed}
            onPress={() => onSave({ name: name.trim(), qty: qty.trim(), amount })}
            disabled={!name.trim() || amount <= 0}
            style={{ flex: 2 }}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}
