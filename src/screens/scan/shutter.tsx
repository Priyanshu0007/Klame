import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { PressScale } from '@/components/press-scale';
import { paper, radius } from '@/theme';

import { shutterSize } from './layout';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const LINE = 5;
const middle = shutterSize / 2;
const ring = middle - LINE / 2;
const around = 2 * Math.PI * ring;

type Props = {
  label: string;
  /** From 0 to 1, how close the camera is to taking the picture by itself. */
  progress: SharedValue<number>;
  color: string;
  onPress: () => void;
};

export function Shutter({ label, progress, color, onPress }: Props) {
  const filled = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - progress.get()) }));

  return (
    <View style={styles.shutter}>
      <Svg width={shutterSize} height={shutterSize} style={StyleSheet.absoluteFill}>
        <Circle cx={middle} cy={middle} r={ring} fill="none" stroke={paper} strokeOpacity={0.3} strokeWidth={LINE} />
        <AnimatedCircle
          animatedProps={filled}
          cx={middle}
          cy={middle}
          r={ring}
          fill="none"
          stroke={color}
          strokeWidth={LINE}
          strokeDasharray={around}
          transform={`rotate(-90 ${middle} ${middle})`}
        />
      </Svg>
      <PressScale accessibilityLabel={label} onPress={onPress} hitSlop={LINE * 2} style={styles.button}>
        {null}
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  shutter: { width: shutterSize, height: shutterSize, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: shutterSize - LINE * 4,
    height: shutterSize - LINE * 4,
    borderRadius: radius.round,
    backgroundColor: paper,
  },
});
