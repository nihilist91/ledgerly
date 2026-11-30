import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useT } from '@/i18n/useT';
import { formatMoney } from '@/lib/money';
import { ACCOUNT_ICON } from '@/lib/walletTypes';
import { useBalances } from '@/store/useAccounts';
import { useCurrency } from '@/store/useLedger';
import { useMoney } from '@/store/useMoney';
import { radius, useTheme } from '@/theme';
import { PressableScale, T, type IconName } from './ui';

/**
 * Horizontal chips to choose which account money comes from / goes to.
 * Renders nothing until at least one account exists (so the app works without accounts).
 */
export function AccountPicker({
  value,
  onChange,
  label,
  allowNone = true,
  exclude,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  allowNone?: boolean;
  exclude?: string | null;
}) {
  const c = useTheme();
  const t = useT();
  const currency = useCurrency();
  const accounts = useMoney((s) => s.accounts).filter((a) => !a.archived && a.id !== exclude);
  const { map } = useBalances();
  if (!accounts.length) return null;

  return (
    <View>
      {label ? (
        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {label}
        </T>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
        {accounts.map((a) => {
          const on = value === a.id;
          return (
            <PressableScale
              key={a.id}
              onPress={() => onChange(a.id)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: radius.md,
                backgroundColor: on ? a.color : c.surface,
                borderWidth: 1,
                borderColor: on ? a.color : c.border,
                minWidth: 96,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name={ACCOUNT_ICON[a.kind] as IconName} size={14} color={on ? '#fff' : a.color} />
                <T v="caption" color={on ? '#fff' : c.text} style={{ marginStart: 5, fontWeight: '700' }} numberOfLines={1}>
                  {a.name}
                </T>
              </View>
              <T v="caption" color={on ? '#fff' : c.textMuted} style={{ marginTop: 2, fontVariant: ['tabular-nums'] }}>
                {formatMoney(map.get(a.id) ?? 0, currency)}
              </T>
            </PressableScale>
          );
        })}
        {allowNone && (
          <PressableScale
            onPress={() => onChange(null)}
            style={{ paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.md, backgroundColor: value === null ? c.surfaceAlt : 'transparent', borderWidth: 1, borderColor: c.border }}
          >
            <T v="caption" muted style={{ fontWeight: '600' }}>
              {t('accounts.none')}
            </T>
          </PressableScale>
        )}
        <PressableScale onPress={() => router.push('/account-form')} style={{ paddingHorizontal: 10, justifyContent: 'center' }}>
          <Ionicons name="add-circle-outline" size={22} color={c.primary} />
        </PressableScale>
      </ScrollView>
    </View>
  );
}
