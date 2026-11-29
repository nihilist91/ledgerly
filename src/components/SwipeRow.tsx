import { Ionicons } from '@expo/vector-icons';
import { useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable, { SwipeDirection, type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { radius } from '@/theme';
import type { IconName } from './ui';

export interface SwipeAction {
  icon: IconName;
  label: string;
  color: string;
  onPress: () => void;
}

function LeftPanel({ progress, action }: { progress: SharedValue<number>; action: SwipeAction }) {
  const anim = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4, 1], [0, 0.6, 1]),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.7, 1], 'clamp') }],
  }));
  return (
    <View style={[styles.leftPanel, { backgroundColor: action.color }]}>
      <Animated.View style={[{ alignItems: 'center' }, anim]}>
        <Ionicons name={action.icon} size={22} color="#fff" />
        <Text style={styles.actionText}>{action.label}</Text>
      </Animated.View>
    </View>
  );
}

function RightPanel({ progress, actions, close }: { progress: SharedValue<number>; actions: SwipeAction[]; close: () => void }) {
  const anim = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5, 1], [0, 0.7, 1]) }));
  return (
    <Animated.View style={[styles.rightPanel, anim]}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          accessibilityLabel={a.label}
          onPress={() => {
            haptic.tap();
            close();
            a.onPress();
          }}
          style={[styles.rightBtn, { backgroundColor: a.color }]}
        >
          <Ionicons name={a.icon} size={20} color="#fff" />
          <Text style={styles.actionText}>{a.label}</Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}

/**
 * Swipe right → primary action (settle) fires automatically.
 * Swipe left → reveals secondary actions (edit, remind…).
 */
export function SwipeRow({ children, left, right }: { children: ReactNode; left?: SwipeAction; right?: SwipeAction[] }) {
  const ref = useRef<SwipeableMethods>(null);
  return (
    <Swipeable
      ref={ref}
      friction={1.6}
      leftThreshold={70}
      rightThreshold={40}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={() => haptic.light()}
      onSwipeableOpen={(dir) => {
        if (dir === SwipeDirection.RIGHT && left) {
          ref.current?.close();
          left.onPress();
        }
      }}
      renderLeftActions={left ? (progress) => <LeftPanel progress={progress} action={left} /> : undefined}
      renderRightActions={right?.length ? (progress, _t, m) => <RightPanel progress={progress} actions={right} close={m.close} /> : undefined}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  leftPanel: { flex: 1, borderRadius: radius.lg, justifyContent: 'center', paddingLeft: 24, marginVertical: 0 },
  rightPanel: { flexDirection: 'row', alignItems: 'stretch', gap: 6, paddingLeft: 8 },
  rightBtn: { width: 74, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 12, marginTop: 4 },
});
