import { StyleSheet } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { useTabBar } from '@/hooks/use-tab-bar';
import { space, useColors } from '@/theme';

import { useBoot } from '.';

/**
 * Fades in the tab bar iOS draws, by fading out what covers it. The bar itself cannot be animated
 * until it has been on the screen. It is gone before the first folder gets here.
 */
export function TabBarVeil() {
  const { ground } = useColors();
  const { arriving, progress } = useBoot();
  const tabBar = useTabBar();
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.05], [1, 0], 'clamp'),
  }));
  if (!arriving) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.veil, { height: tabBar.top + space.xxl, backgroundColor: ground }, style]}
    />
  );
}

const styles = StyleSheet.create({
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
