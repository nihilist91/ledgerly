import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { Chip, PressableScale, Segmented, T, type IconName } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { formatDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatMoney } from '@/lib/money';
import { buildReminder, sendSms, sendWhatsApp, shareText, variantCount } from '@/lib/reminders';
import type { Lang, Tone } from '@/lib/types';
import { useCurrency, useLedger, useSnapshot } from '@/store/useLedger';
import { radius, useTheme } from '@/theme';

function SendButton({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={{ flex: 1, height: 56, borderRadius: radius.md, backgroundColor: color, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
      <Ionicons name={icon} size={20} color="#fff" />
      <T v="label" color="#fff" style={{ marginLeft: 8 }}>
        {label}
      </T>
    </PressableScale>
  );
}

export default function Remind() {
  const { personId, loanId } = useLocalSearchParams<{ personId: string; loanId?: string }>();
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const currency = useCurrency();
  const settings = useLedger((s) => s.settings);
  const { summaries, loans } = useSnapshot();
  const summary = summaries.find((s) => s.person.id === personId);

  const openLent = useMemo(() => (summary?.activeLoans ?? []).filter((l) => l.direction === 'lent'), [summary]);
  const [selected, setSelected] = useState<string | 'all'>(loanId ?? (openLent.length === 1 ? openLent[0].id : 'all'));
  const [tone, setTone] = useState<Tone>(settings.tone);
  const [lang, setLang] = useState<Lang>(settings.lang);
  const [variant, setVariant] = useState(0);
  const [edited, setEdited] = useState<string | null>(null);

  const loan = selected !== 'all' ? loans.get(selected) : undefined;

  const generated = useMemo(() => {
    if (!summary) return '';
    const amount = loan ? loan.remaining : summary.owedToMe;
    const dueDates = (loan ? [loan] : openLent).map((l) => l.dueDate).filter((d): d is number => d !== null);
    return buildReminder(
        lang,
        tone,
        {
          name: summary.person.name,
          amount: formatMoney(amount, currency),
          what: loan?.note ?? (openLent.length === 1 ? openLent[0].note : null),
          date: loan ? formatDate(loan.date) : openLent.length === 1 ? formatDate(openLent[0].date) : null,
          due: dueDates.length ? formatDate(Math.min(...dueDates)) : null,
          me: settings.userName || undefined,
        },
        variant,
    );
  }, [summary, loan, openLent, tone, lang, variant, currency, settings.userName]);

  const text = edited ?? generated;

  if (!summary) return null;

  const send = async (fn: () => Promise<void>) => {
    haptic.light();
    try {
      await fn();
    } catch {
      Alert.alert(t('remind.cantOpen'), t('remind.cantOpenBody'));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Avatar person={summary.person} size={44} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <T v="label">{summary.person.name}</T>
            <T v="caption" muted>
              {summary.person.phone ?? t('remind.noPhone')}
            </T>
          </View>
        </View>

        {openLent.length > 1 && (
          <>
            <T v="label" muted style={{ marginTop: 20, marginBottom: 8 }}>
              {t('remind.about')}
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label={`${t('remind.everything')} · ${formatMoney(summary.owedToMe, currency)}`} active={selected === 'all'} onPress={() => {
                  setSelected('all');
                  setEdited(null);
                }} />
              {openLent.map((l) => (
                <Chip key={l.id} label={`${l.note ?? formatDate(l.date)} · ${formatMoney(l.remaining, currency)}`} active={selected === l.id} onPress={() => {
                    setSelected(l.id);
                    setEdited(null);
                  }} />
              ))}
            </ScrollView>
          </>
        )}

        <T v="label" muted style={{ marginTop: 20, marginBottom: 8 }}>
          {t('remind.tone')}
        </T>
        <Segmented<Tone>
          value={tone}
          onChange={(t) => {
            setTone(t);
            setVariant(0);
            setEdited(null);
          }}
          options={[
            { value: 'casual', label: '😎 ' + t('tone.casual') },
            { value: 'friendly', label: '😊 ' + t('tone.friendly') },
            { value: 'formal', label: '🎩 ' + t('tone.formal') },
          ]}
        />
        <T v="label" muted style={{ marginTop: 16, marginBottom: 8 }}>
          {t('remind.language')}
        </T>
        <Segmented<Lang>
          value={lang}
          onChange={(l) => {
            setLang(l);
            setVariant(0);
            setEdited(null);
          }}
          options={[
            { value: 'en', label: 'English' },
            { value: 'fr', label: 'Français' },
            { value: 'ar', label: 'العربية' },
          ]}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
          <T v="label" muted>
            {t('remind.message')}
          </T>
          {variantCount(lang, tone) > 1 && (
            <PressableScale onPress={() => {
                setVariant((v) => v + 1);
                setEdited(null);
              }} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="shuffle" size={16} color={c.primary} />
              <T v="caption" color={c.primary} style={{ marginLeft: 4, fontWeight: '700' }}>
                {t('remind.another')}
              </T>
            </PressableScale>
          )}
        </View>
        <Animated.View key={`${tone}-${lang}-${variant}`} entering={FadeIn.duration(200)}>
          <View style={{ backgroundColor: c.dark ? '#1F3B32' : '#DCF8C6', borderRadius: radius.lg, borderTopRightRadius: 6, padding: 4 }}>
            <TextInput
              value={text}
              onChangeText={setEdited}
              multiline
              style={{ color: c.dark ? '#E7F5EE' : '#10231A', fontSize: 15.5, lineHeight: 22, padding: 12, minHeight: 120, textAlign: lang === 'ar' ? 'right' : 'left', textAlignVertical: 'top' }}
            />
          </View>
        </Animated.View>
        <T v="caption" faint style={{ marginTop: 8 }}>
          {t('remind.editable')}
        </T>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingBottom: insets.bottom + 14 }}>
        <SendButton icon="logo-whatsapp" label="WhatsApp" color="#1FA855" onPress={() => send(() => sendWhatsApp(summary.person.phone, text))} />
        <SendButton icon="chatbox-outline" label="SMS" color={c.primary} onPress={() => send(() => sendSms(summary.person.phone, text))} />
        <PressableScale onPress={() => send(() => shareText(text))} style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="share-outline" size={22} color={c.text} />
        </PressableScale>
      </View>
    </View>
  );
}
