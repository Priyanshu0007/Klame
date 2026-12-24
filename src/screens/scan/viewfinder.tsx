import { useEffect, useEffectEvent, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Camera, type CameraDevice, type CameraOutput, type CameraRef } from 'react-native-vision-camera';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/app-text';
import { folderInk, motion, paper, pressCurve, radius, space } from '@/theme';

import { PageOutline } from './page-outline';

const FOCUS_SIZE = 72;
/** Beyond this, print is only larger and no clearer. */
const MOST_ZOOM = 6;

type Props = {
  ref: Ref<CameraRef>;
  device: CameraDevice;
  active: boolean;
  outputs: CameraOutput[];
  /** Photos are turned with the phone. Pages are not: a phone held flat does not know which way is up. */
  turnsWithPhone: boolean;
  outline: SharedValue<number[]>;
  shown: SharedValue<number>;
  /** 1 while the picture is being taken. */
  blink: SharedValue<number>;
  color: string;
  hint?: string;
  onFocus: (point: { x: number; y: number }) => void;
  onZoom: (zoom: number) => void;
  onProblem: (error: Error) => void;
};

/** The camera's picture, with the page marked in it. */
export function Viewfinder(props: Props) {
  const { ref, device, active, outputs, turnsWithPhone, outline, shown, blink, color, hint, onFocus, onZoom, onProblem } = props;
  const focus = useSharedValue({ x: 0, y: 0 });
  const focusing = useSharedValue(0);

  const zoom = useSharedValue(1);
  const zoomBefore = useSharedValue(1);
  const { minZoom } = device;
  const maxZoom = Math.min(device.maxZoom, MOST_ZOOM);
  const pinch = Gesture.Pinch()
    .onStart(() => zoomBefore.set(zoom.get()))
    .onUpdate((event) => {
      const next = Math.min(maxZoom, Math.max(minZoom, zoomBefore.get() * event.scale));
      // The camera is told only what can be seen.
      if (Math.abs(next / zoom.get() - 1) < 0.01) return;
      zoom.set(next);
      scheduleOnRN(onZoom, next);
    });

  // Android's camera forgets its zoom when it stops, so every start is without one.
  const resetZoom = useEffectEvent(() => {
    if (zoom.get() === 1) return;
    zoom.set(1);
    onZoom(1);
  });
  useEffect(() => {
    if (!active) resetZoom();
  }, [active]);

  const tap = Gesture.Tap()
    .maxDuration(400)
    .onEnd((event) => {
      focus.set({ x: event.x, y: event.y });
      focusing.set(withSequence(withTiming(1, { duration: 140 }), withDelay(700, withTiming(0, { duration: 240 }))));
      scheduleOnRN(onFocus, { x: event.x, y: event.y });
    });

  const focusRing = useAnimatedStyle(() => ({
    opacity: focusing.get(),
    transform: [
      { translateX: focus.get().x - FOCUS_SIZE / 2 },
      { translateY: focus.get().y - FOCUS_SIZE / 2 },
      { scale: 1.25 - 0.25 * focusing.get() },
    ],
  }));
  const shutter = useAnimatedStyle(() => ({ opacity: blink.get() }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, tap)}>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        <Camera
          ref={ref}
          device={device}
          isActive={active}
          outputs={outputs}
          resizeMode="cover"
          // Android's faster kind of preview comes back squashed after another screen has covered it.
          implementationMode="compatible"
          orientationSource={turnsWithPhone ? 'device' : 'interface'}
          onError={onProblem}
          style={StyleSheet.absoluteFill}
        />
        <PageOutline outline={outline} shown={shown} color={color} />
        <Animated.View pointerEvents="none" style={[styles.focus, focusRing]} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shutter, shutter]} />
        <View pointerEvents="none" style={styles.hints}>
          <Animated.View
            style={[
              styles.hint,
              {
                opacity: hint ? 1 : 0,
                transitionProperty: 'opacity',
                transitionDuration: motion.settle,
                transitionTimingFunction: pressCurve,
              },
            ]}>
            <AppText
              variant="label"
              accessibilityLiveRegion="polite"
              maxFontSizeMultiplier={1.4}
              style={styles.hintText}>
              {hint ?? ' '}
            </AppText>
          </Animated.View>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  focus: {
    position: 'absolute',
    width: FOCUS_SIZE,
    height: FOCUS_SIZE,
    borderRadius: radius.round,
    borderWidth: 2,
    borderColor: paper,
    boxShadow: '0 0 6px rgba(10, 13, 17, 0.5)',
  },
  shutter: { backgroundColor: '#000000' },
  hints: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, alignItems: 'center' },
  hint: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
    backgroundColor: folderInk,
  },
  hintText: { color: paper },
});
