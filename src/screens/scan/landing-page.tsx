import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion, pageEasing, paper, radius } from '@/theme';

export type Frame = { x: number; y: number; width: number; height: number };

type Props = { uri: string; from: Frame; to: Frame; onLanded: () => void };

/** The straightened page, on its way from where it was in the camera to the stack. */
export function LandingPage({ uri, from, to, onLanded }: Props) {
  const shown = useSharedValue(0);
  const travel = useSharedValue(0);

  /** Only once its picture is there, or a blank page would appear first. */
  const leave = () => {
    shown.set(withTiming(1, { duration: motion.press }));
    travel.set(
      // Long enough to see that the page is straight now.
      withDelay(
        260,
        withTiming(1, { duration: motion.page, easing: pageEasing }, (finished) => {
          if (finished) scheduleOnRN(onLanded);
        })
      )
    );
  };

  const moving = useAnimatedStyle(() => {
    const along = travel.get();
    const between = (start: number, end: number) => start + (end - start) * along;
    return {
      opacity: shown.get(),
      transform: [
        { translateX: between(0, to.x + to.width / 2 - from.x - from.width / 2) },
        { translateY: between(0, to.y + to.height / 2 - from.y - from.height / 2) },
        { scale: between(1, to.width / from.width) },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.page,
        { left: from.x, top: from.y, width: from.width, height: from.height },
        moving,
      ]}>
      <Image
        cachePolicy="memory"
        source={{ uri }}
        contentFit="cover"
        contentPosition="top"
        onLoad={leave}
        onError={onLanded}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { position: 'absolute', backgroundColor: paper, borderRadius: radius.paper, overflow: 'hidden' },
});
