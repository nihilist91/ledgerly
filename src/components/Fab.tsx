import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { radius, useTheme } from '@/theme';
import { PressableScale } from './ui';

export function Fab({ personId, bottom = 24 }: { personId?: string; bottom?: number }) {
  const c = useTheme();
  return (
    <Animated.View entering={ZoomIn.delay(200).springify()} style={[styles.wrap, { bottom }]}>
      <PressableScale
        accessibilityLabel="+"
        hapticOnPress={false}
        scaleTo={0.92}
        onPress={() => {
          haptic.medium();
          router.push(personId ? { pathname: '/add', params: { personId } } : '/add');
        }}
        onLongPress={
          personId
            ? undefined
            : () => {
                haptic.medium();
                router.push('/split');
              }
        }
        style={[styles.fab, { backgroundColor: c.primary, shadowColor: c.primary }]}
      >
        <Ionicons name="add" size={30} color={c.onPrimary} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 20 },
  fab: {
    width: 62,
    height: 62,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
});
