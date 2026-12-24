import type { PageCorners } from 'page-scanner';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { folderInk } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  corners: SharedValue<PageCorners>;
  width: number;
  height: number;
  color: string;
  /** Darkens what is outside the page. */
  dim?: boolean;
};

function outline({ topLeft, topRight, bottomRight, bottomLeft }: PageCorners, width: number, height: number) {
  'worklet';
  const at = (point: { x: number; y: number }) => `${point.x * width} ${point.y * height}`;
  return `M${at(topLeft)}L${at(topRight)}L${at(bottomRight)}L${at(bottomLeft)}Z`;
}

/** The page's outline on its picture. */
export function EdgeLines({ corners, width, height, color, dim }: Props) {
  // Each reads `corners` itself: a value read inside another function does not start an update.
  const line = useAnimatedProps(() => ({ d: outline(corners.get(), width, height) }));
  const outside = useAnimatedProps(() => ({
    d: `M0 0H${width}V${height}H0Z${outline(corners.get(), width, height)}`,
  }));

  return (
    <Svg pointerEvents="none" width={width} height={height} style={[StyleSheet.absoluteFill, styles.lines]}>
      {dim && <AnimatedPath animatedProps={outside} fill="#0A0D11" fillOpacity={0.55} fillRule="evenodd" />}
      <AnimatedPath animatedProps={line} fill="none" stroke={folderInk} strokeOpacity={0.45} strokeWidth={5} strokeLinejoin="round" />
      <AnimatedPath animatedProps={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
}

// A line along the edge of the picture is half outside it.
const styles = StyleSheet.create({ lines: { overflow: 'visible' } });
