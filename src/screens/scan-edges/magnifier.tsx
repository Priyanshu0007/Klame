import { Image } from 'expo-image';
import type { PageCorners } from 'page-scanner';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { motion, pageEasing, paper, radius } from '@/theme';

import { EdgeLines } from './edge-lines';
import { handleReach } from './handles';

const SIZE = 124;
const ZOOM = 2;

type Props = {
  photo: string;
  corners: SharedValue<PageCorners>;
  touched: SharedValue<{ x: number; y: number }>;
  moving: SharedValue<number>;
  width: number;
  height: number;
  color: string;
};

/** Shows what is under the finger, in the top corner that the finger is not in. */
export function Magnifier({ photo, corners, touched, moving, width, height, color }: Props) {
  const onRight = useSharedValue(1);

  useAnimatedReaction(
    // Some way past the middle before it changes sides, so that it does not go back and forth.
    () => (touched.get().x < 0.45 ? 1 : touched.get().x > 0.55 ? 0 : null),
    (next, before) => {
      if (next === null || next === before) return;
      onRight.set(moving.get() > 0 ? withTiming(next, { duration: motion.settle, easing: pageEasing }) : next);
    }
  );

  const place = useAnimatedStyle(() => ({
    opacity: moving.get(),
    transform: [{ translateX: onRight.get() * (width - SIZE) }, { scale: 0.9 + 0.1 * moving.get() }],
  }));
  const picture = useAnimatedStyle(() => ({
    transform: [
      { translateX: SIZE / 2 - touched.get().x * width * ZOOM },
      { translateY: SIZE / 2 - touched.get().y * height * ZOOM },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.magnifier, place]}>
      <View style={styles.glass}>
        <Animated.View style={[styles.picture, { width: width * ZOOM, height: height * ZOOM }, picture]}>
          <Image cachePolicy="memory" source={{ uri: photo }} contentFit="fill" style={StyleSheet.absoluteFill} />
          <EdgeLines corners={corners} width={width * ZOOM} height={height * ZOOM} color={color} />
        </Animated.View>
        <View style={styles.dot} />
      </View>
    </Animated.View>
  );
}

const DOT = 6;

const styles = StyleSheet.create({
  magnifier: {
    position: 'absolute',
    top: handleReach,
    left: handleReach,
    width: SIZE,
    height: SIZE,
    borderRadius: radius.round,
    boxShadow: '0 6px 20px rgba(10, 13, 17, 0.5)',
  },
  glass: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.round,
    borderWidth: 3,
    borderColor: paper,
    backgroundColor: '#0A0D11',
  },
  // Placed from the inside of the border.
  picture: { position: 'absolute', left: -3, top: -3 },
  dot: {
    position: 'absolute',
    left: SIZE / 2 - DOT / 2 - 3,
    top: SIZE / 2 - DOT / 2 - 3,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: paper,
    boxShadow: '0 0 0 1.5px rgba(22, 27, 34, 0.7)',
  },
});
