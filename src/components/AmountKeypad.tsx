import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { evaluateLive, hasOperator } from '@/lib/calc';
import { haptic } from '@/lib/haptics';
import { currencyOf, formatMoney, toMinor } from '@/lib/money';
import { radius, useTheme } from '@/theme';
import { PressableScale } from './ui';

const ROWS = [
  ['C', '(', ')', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['.', '0', '⌫', '='],
];
const OPS = new Set(['÷', '×', '−', '+']);

/**
 * Amount entry with a built-in calculator: type "120 / 3" or "450 + 75" straight in.
 * `value` is the raw expression; parent reads the result via `evaluateLive`.
 */
export function AmountKeypad({ value, onChange, currency, accent, compact }: { value: string; onChange: (v: string) => void; currency: string; accent?: string; compact?: boolean }) {
  const c = useTheme();
  const tint = accent ?? c.primary;
  const result = evaluateLive(value);
  const isExpr = hasOperator(value);
  const cur = currencyOf(currency);

  const press = (k: string) => {
    haptic.tap();
    let v = value;
    if (k === 'C') v = '';
    else if (k === '⌫') v = v.slice(0, -1);
    else if (k === '=') v = result !== null ? String(result) : v;
    else if (OPS.has(k)) {
      if (!v && k !== '−') return;
      v = /[÷×−+]$/.test(v) ? v.slice(0, -1) + k : v + k;
    } else if (k === '.') {
      const lastNum = v.split(/[÷×−+()]/).pop() ?? '';
      if (lastNum.includes('.')) return;
      v = v + (lastNum === '' ? '0.' : '.');
    } else {
      const lastNum = v.split(/[÷×−+()]/).pop() ?? '';
      const dec = lastNum.split('.')[1];
      if (dec !== undefined && dec.length >= 2) return; // max 2 decimals
      if (lastNum === '0' && k !== '.') v = v.slice(0, -1);
      v = v + k;
    }
    if (v.length > 40) return;
    onChange(v);
  };

  const keyH = compact ? 50 : 58;

  return (
    <View>
      <View style={{ alignItems: 'center', paddingVertical: compact ? 8 : 18, minHeight: compact ? 84 : 116, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          {!cur.suffix && <Text style={[styles.symbol, { color: c.textFaint }]}>{cur.symbol}</Text>}
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{ fontSize: isExpr ? 30 : 52, fontWeight: '700', color: value ? c.text : c.textFaint, letterSpacing: -1, fontVariant: ['tabular-nums'], maxWidth: '85%' }}
          >
            {value || '0'}
          </Text>
          {cur.suffix && <Text style={[styles.symbol, { color: c.textFaint, marginLeft: 6 }]}>{cur.symbol}</Text>}
        </View>
        {isExpr && (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={[styles.resultPill, { backgroundColor: tint + '1F' }]}>
            <Ionicons name="calculator-outline" size={14} color={tint} />
            <Text style={{ color: tint, fontWeight: '700', marginLeft: 6, fontVariant: ['tabular-nums'] }}>
              {result !== null ? `= ${formatMoney(toMinor(result), currency)}` : '…'}
            </Text>
          </Animated.View>
        )}
      </View>
      <View style={{ gap: 8 }}>
        {ROWS.map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row', gap: 8 }}>
            {row.map((k) => {
              const op = OPS.has(k) || k === '=';
              const util = k === 'C' || k === '(' || k === ')';
              return (
                <PressableScale
                  key={k}
                  hapticOnPress={false}
                  onPress={() => press(k)}
                  onLongPress={k === '⌫' ? () => onChange('') : undefined}
                  accessibilityLabel={k === '⌫' ? 'Backspace' : k}
                  style={[
                    styles.key,
                    { height: keyH, backgroundColor: op ? tint + (c.dark ? '2E' : '18') : util ? c.surfaceAlt : c.surface, borderColor: c.border },
                  ]}
                >
                  {k === '⌫' ? (
                    <Ionicons name="backspace-outline" size={24} color={c.text} />
                  ) : (
                    <Text style={{ fontSize: op ? 24 : 22, fontWeight: op ? '600' : '500', color: op ? tint : util ? c.textMuted : c.text }}>{k}</Text>
                  )}
                </PressableScale>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  symbol: { fontSize: 24, fontWeight: '600', marginBottom: 9, marginRight: 4 },
  resultPill: { flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  key: { flex: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
