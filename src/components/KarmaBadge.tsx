import { View } from 'react-native';
import { useT } from '@/i18n/useT';
import type { Karma } from '@/lib/types';
import { radius, useTheme } from '@/theme';
import { T } from './ui';

export function karmaColor(score: number, c: ReturnType<typeof useTheme>) {
  return score >= 70 ? c.owed : score >= 50 ? c.amber : c.owe;
}

export function KarmaRing({ karma, size = 54 }: { karma: Karma | null; size?: number }) {
  const c = useTheme();
  const color = karma ? karmaColor(karma.score, c) : c.textFaint;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 4,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color + '14',
      }}
    >
      <T v="money" color={color} style={{ fontSize: size * 0.32 }}>
        {karma ? karma.score : '–'}
      </T>
    </View>
  );
}

export function KarmaPill({ karma }: { karma: Karma | null }) {
  const c = useTheme();
  const t = useT();
  if (!karma) {
    return (
      <View style={{ backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }}>
        <T v="caption" muted>
          ✨ {t('karma.new')}
        </T>
      </View>
    );
  }
  const color = karmaColor(karma.score, c);
  return (
    <View style={{ backgroundColor: color + '1F', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center' }}>
      <T v="caption" color={color} style={{ fontWeight: '700' }}>
        {karma.emoji} {t(`karma.${karma.tier}`)} · {karma.score}
      </T>
      {karma.streak >= 2 && (
        <T v="caption" color={color} style={{ marginLeft: 6 }}>
          🔥{karma.streak}
        </T>
      )}
    </View>
  );
}
