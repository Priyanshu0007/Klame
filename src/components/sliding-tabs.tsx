import { useFocusEffect } from 'expo-router';
import { selectionAsync } from 'expo-haptics';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, State } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  interpolate,
  makeMutable,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { radius, space, useColors, useIsDark } from '@/theme';

import { AppText } from './app-text';
import { TabIcon, tabs, useFloatingSurface, type Tab } from './floating-tabs';

/**
 * Where the pill is, counted in tabs from the left. Each screen draws its own bar, so they all read
 * the same pill: it keeps moving on the next screen from where it was on the last.
 */
const pillAt = makeMutable(0);
/** From 0, lying in the bar, to 1, held up by a finger. */
const lift = makeMutable(0);

const follow = { duration: 180, dampingRatio: 1 };
const settle = { duration: 380, dampingRatio: 0.85 };
const rise = { duration: 160, dampingRatio: 1 };

const LAST = tabs.length - 1;
/** A flick carries the pill as far as it would go in this many seconds. */
const FLICK = 0.08;
/** How far the pill follows a finger past the first or last tab. */
const PAST_END = 0.12;

type Props = { current: string; onOpen: (name: string) => void };

/** The tabs, with a pill behind the open one that can be dragged to another, like the one iOS draws. */
export function SlidingTabs({ current, onOpen }: Props) {
  const colors = useColors();
  const isDark = useIsDark();
  const surface = useFloatingSurface();
  const width = useSharedValue(0);
  const nearest = useSharedValue(0);
  const index = tabs.findIndex((tab) => tab.name === current);

  // The tab can also change without the bar, such as with Android's Back button.
  useFocusEffect(useCallback(() => pillAt.set(withSpring(index, settle)), [index]));

  const openAt = (at: number) => onOpen(tabs[at].name);

  const tabWidth = () => {
    'worklet';
    return (width.get() - space.xs * 2) / tabs.length;
  };
  const under = (x: number) => {
    'worklet';
    const at = (x - space.xs) / tabWidth() - 0.5;
    const inside = clamp(at, 0, LAST);
    return inside + (at - inside) * PAST_END;
  };

  // A touch that never moves ends as failed, not cancelled, and is a tap.
  const drag = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .onBegin((event) => {
      const at = under(event.x);
      nearest.set(clamp(Math.round(at), 0, LAST));
      pillAt.set(withSpring(at, follow));
      lift.set(withSpring(1, rise));
    })
    .onUpdate((event) => {
      const at = under(event.x);
      pillAt.set(withSpring(at, follow));
      const next = clamp(Math.round(at), 0, LAST);
      if (next === nearest.get()) return;
      nearest.set(next);
      scheduleOnRN(selectionAsync);
    })
    .onFinalize((event) => {
      const cancelled = event.state === State.CANCELLED;
      const flicked = under(event.x) + (event.velocityX / tabWidth()) * FLICK;
      const to = cancelled ? index : clamp(Math.round(flicked), 0, LAST);
      pillAt.set(withSpring(to, settle));
      // A quick tap still lifts the pill on its way.
      lift.set(withSequence(withSpring(1, rise), withSpring(0, settle)));
      if (!cancelled) scheduleOnRN(openAt, to);
    });

  const pill = useAnimatedStyle(() => ({
    transform: [{ translateX: `${pillAt.get() * 100}%` }],
  }));
  const lying = useAnimatedStyle(() => ({ opacity: 1 - lift.get() }));
  const held = useAnimatedStyle(() => ({ opacity: lift.get() }));

  return (
    <GestureDetector gesture={drag}>
      <View
        onLayout={(event) => width.set(event.nativeEvent.layout.width)}
        style={[styles.bar, surface]}>
        <View pointerEvents="none" style={styles.track}>
          <Animated.View style={[styles.pill, pill]}>
            <Animated.View style={[styles.fill, { backgroundColor: colors.line }, lying]} />
            <Animated.View style={[styles.fill, isDark ? styles.glassDark : styles.glass, held]} />
          </Animated.View>
        </View>
        {tabs.map((tab, at) => (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: at === index }}
            // For screen readers and keyboards. Fingers go to the gesture above.
            pointerEvents="none"
            onPress={() => openAt(at)}
            style={styles.tab}>
            <TabFace tab={tab} at={at} />
          </Pressable>
        ))}
      </View>
    </GestureDetector>
  );
}

/** Fills its icon in as the pill comes over it. */
function TabFace({ tab, at }: { tab: Tab; at: number }) {
  /** From 0, a tab or more away, to 1, right under the pill. */
  const near = useDerivedValue(() => clamp(1 - Math.abs(pillAt.get() - at), 0, 1));
  const outline = useAnimatedStyle(() => ({ opacity: interpolate(near.get(), [0.4, 0.8], [1, 0], 'clamp') }));
  const filled = useAnimatedStyle(() => ({ opacity: interpolate(near.get(), [0.4, 0.8], [0, 1], 'clamp') }));

  return (
    <View style={styles.face}>
      {tab.filled ? (
        <View>
          <Animated.View style={outline}>
            <TabIcon tab={tab} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, filled]}>
            <TabIcon tab={tab} selected />
          </Animated.View>
        </View>
      ) : (
        <TabIcon tab={tab} />
      )}
      <AppText variant="tab" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {tab.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: 'row', padding: space.xs, borderRadius: radius.round },
  track: {
    position: 'absolute',
    top: space.xs,
    bottom: space.xs,
    left: space.xs,
    right: space.xs,
  },
  pill: { width: `${100 / tabs.length}%`, height: '100%' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.round },
  glass: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    boxShadow: '0 0 0 1px rgba(10, 13, 17, 0.07), 0 4px 16px rgba(10, 13, 17, 0.2)',
  },
  glassDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.16), 0 4px 16px rgba(0, 0, 0, 0.4)',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  face: { alignItems: 'center' },
});
