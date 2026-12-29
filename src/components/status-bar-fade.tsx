import { StyleSheet, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useColors } from '@/theme';

/** Fades a screen's content out as it scrolls under the clock. Goes after the list it covers. */
export function StatusBarFade({ style }: { style?: AnimatedStyle<ViewStyle> }) {
  const { ground } = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.fade,
        {
          // Ends where the titles start, so it only shows once something scrolls.
          height: insets.top + space.md,
          backgroundImage: `linear-gradient(to bottom, ${ground} 60%, ${ground}CC 80%, ${ground}00 100%)`,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', top: 0, left: 0, right: 0 },
});
