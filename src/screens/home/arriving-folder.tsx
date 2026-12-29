import { StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { folderColors, folderInk, paper } from '@/theme';

import { splashFront, type ArrivalFrame } from './arrival-geometry';
import { FRONT_TOP } from './folder-geometry';

type Props = { frame: SharedValue<ArrivalFrame>; width: number };

/** What the drawing of the back covers, in the units of the splash image. */
const view = { top: 304, height: 236 } as const;

/** The back and the paper of the folder on the splash screen, going down behind its front. */
export function SplashBack({ frame, width }: Props) {
  const unit = width / splashFront.width;
  // The lowest point of the paper has to clear the top of the front.
  const depth = (splashFront.top - view.top) * unit;
  const style = useAnimatedStyle(() => ({
    opacity: frame.get().tucked < 1 ? 1 : 0,
    transform: [{ translateY: frame.get().tucked * depth }],
  }));
  return (
    <Animated.View style={[styles.back, { top: FRONT_TOP - depth }, style]}>
      <Svg
        width={width}
        height={view.height * unit}
        viewBox={`${splashFront.left} ${view.top} ${splashFront.width} ${view.height}`}>
        <Path
          fill={folderColors.gold.back}
          d="M250.5 356A42 42 0 0 1 292.5 314H452C466 314 473 321 480 332L495 358H736A37.5 37.5 0 0 1 773.5 395.5V540H250.5Z"
        />
        <G transform="translate(325.9 382.2) rotate(-4)">
          <Rect width={350} height={120} rx={18} fill={paper} />
          <Rect x={32} y={30} width={44} height={32} rx={8} fill="#2B5BD7" />
          <Rect x={208} y={38} width={110} height={16} rx={8} fill={folderInk} />
        </G>
      </Svg>
    </Animated.View>
  );
}

/**
 * The front on its way to the card. It gets shorter without being squashed, because two panels that
 * lie over each other slide together.
 */
export function ArrivingFront({ frame, color }: { frame: SharedValue<ArrivalFrame>; color: string }) {
  const look = () => {
    'worklet';
    return {
      borderRadius: frame.get().corner,
      backgroundColor: interpolateColor(
        frame.get().colored,
        [0, 1],
        [folderColors.gold.front, color]
      ),
    };
  };
  const upper = useAnimatedStyle(look);
  const lower = useAnimatedStyle(() => ({
    ...look(),
    transform: [{ translateY: frame.get().extraHeight }],
  }));
  return (
    <>
      <Animated.View style={[styles.front, upper]} />
      <Animated.View style={[styles.front, lower]} />
    </>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 0 },
  front: { position: 'absolute', top: FRONT_TOP, left: 0, right: 0, bottom: 0, borderCurve: 'continuous' },
});
