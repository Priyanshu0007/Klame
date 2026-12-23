import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { folderInk } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = { outline: SharedValue<number[]>; shown: SharedValue<number>; color: string };

/** Marks the page in front of the camera. A dark line under the coloured one shows on white paper. */
export function PageOutline({ outline, shown, color }: Props) {
  const path = useAnimatedProps(() => {
    const [ax, ay, bx, by, cx, cy, dx, dy] = outline.get();
    return { d: `M${ax} ${ay}L${bx} ${by}L${cx} ${cy}L${dx} ${dy}Z` };
  });
  const visible = useAnimatedStyle(() => ({ opacity: shown.get() }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, visible]}>
      <Svg width="100%" height="100%">
        <AnimatedPath
          animatedProps={path}
          fill={color}
          fillOpacity={0.2}
          stroke={folderInk}
          strokeOpacity={0.4}
          strokeWidth={7}
          strokeLinejoin="round"
        />
        <AnimatedPath
          animatedProps={path}
          fill="none"
          stroke={color}
          strokeWidth={3.5}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}
