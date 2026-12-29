import { Image } from 'expo-image';
import { useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SharedPageImage } from '@/components/page-image';
import { haptics } from '@/haptics';
import type { VaultDocument } from '@/store/types';
import { radius } from '@/theme';

import { usePageUri, useSharpPageUri } from './use-page-uri';
import {
  clampOffset,
  lineStart,
  MAX_SCALE,
  nextStep,
  offsetRange,
  zoomAround,
  type PageFrame,
  type Placement,
  type Room,
} from './zoom';

const DOUBLE_TAP_SCALE = 2;
/** Below this a pinch counts as closing the zoom. */
const ZOOMED_FROM = 1.15;
/** A finger that moves further than this is dragging the page. Without it iOS counts both. */
const TAP_DISTANCE = 12;
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

const settle = { duration: 380, dampingRatio: 1 } as const;
const atRest: Placement = { x: 0, y: 0, scale: 1 };

export type PageHandle = {
  /** One step in (1) or out (-1). */
  step: (direction: 1 | -1) => void;
  fit: () => void;
  /** Puts the page back at once, without moving there. */
  reset: () => void;
};

type Props = {
  ref?: Ref<PageHandle>;
  document: VaultDocument;
  index: number;
  frame: PageFrame;
  room: Room;
  /** The page being looked at. It alone moves between screens. */
  current: boolean;
  /** Where the page starts, when it was already zoomed on the screen before. */
  start?: Placement;
  /** Follows this page's zoom while it is the current one. */
  shownScale?: SharedValue<number>;
  /** Hides the large drawing, which would stay behind while the page moves to the last screen. */
  leaving?: boolean;
  onTap: () => void;
  onZoomChange?: (zoomed: boolean) => void;
  /** Takes over a finished pinch. Without it the page stays zoomed here. */
  onPinched?: (placement: Placement) => void;
  /** Called when the page is pulled down far or fast enough. */
  onDismiss: () => void;
  /** Lies on the paper and moves with it. */
  children?: ReactNode;
};

/** One page. Pinch, double tap, drag to move around, and pull down to go back. */
export function ZoomablePage({
  ref,
  document,
  index,
  frame,
  room,
  current,
  start = atRest,
  shownScale,
  leaving,
  onTap,
  onZoomChange,
  onPinched,
  onDismiss,
  children,
}: Props) {
  const screen = useWindowDimensions();
  const [zoomed, setZoomed] = useState(start.scale > 1);
  // Stays on after the first zoom, so zooming in again is sharp at once.
  const [sharp, setSharp] = useState(start.scale > 1);
  const uri = usePageUri(document, index);
  const sharpUri = useSharpPageUri(document, index, sharp);
  const scrolls = !onPinched && frame.height > room.bottom - room.top + 1;

  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const scale = useSharedValue(start.scale);
  const from = useSharedValue(atRest);
  const startFocal = useSharedValue({ x: 0, y: 0 });
  const pulling = useSharedValue(false);
  /** Letting go of the page now would close it. */
  const pulledFar = useSharedValue(false);
  /** Said once in a pinch, or fingers resting at the largest size would say it over and over. */
  const saidLimit = useSharedValue(false);
  const gliding = useSharedValue(false);

  useAnimatedReaction(
    () => scale.get(),
    (now) => {
      if (current) shownScale?.set(now);
    }
  );

  const reportZoom = (next: boolean) => {
    setZoomed(next);
    if (next) setSharp(true);
    onZoomChange?.(next);
  };

  const settleTo = (target: { x: number; y: number }, nextScale: number) => {
    'worklet';
    const offset = clampOffset(target, nextScale, frame, room);
    x.set(withSpring(offset.x, settle));
    y.set(withSpring(offset.y, settle));
    scale.set(withSpring(nextScale, settle));
    scheduleOnRN(reportZoom, nextScale > 1);
  };

  const springBack = () => {
    'worklet';
    x.set(withSpring(0, settle));
    y.set(withSpring(0, settle));
    scale.set(withSpring(1, settle));
  };

  const placement = (): Placement => {
    'worklet';
    return { x: x.get(), y: y.get(), scale: scale.get() };
  };

  const stopGliding = () => {
    'worklet';
    if (!gliding.get()) return;
    gliding.set(false);
    cancelAnimation(x);
    cancelAnimation(y);
  };

  useImperativeHandle(ref, () => ({
    step: (direction) => {
      const now = placement();
      const next = nextStep(now.scale, direction);
      // From full width it zooms in on the start of the page, and after that on the middle.
      const point =
        now.scale < ZOOMED_FROM && direction === 1
          ? { x: room.left, y: Math.max(room.top, frame.centerY + now.y - frame.height / 2) }
          : { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 };
      settleTo(zoomAround(now, next, point, point, frame), next);
    },
    fit: () => settleTo({ x: 0, y: y.get() / scale.get() }, 1),
    reset: () => {
      x.set(0);
      y.set(0);
      scale.set(1);
    },
  }));

  // Claims the touch as soon as a second finger lands. Without it, Android's page list takes the
  // first finger's sideways movement and turns the page before the pinch is recognised.
  // iOS already gives the pinch priority.
  const twoFingers = Gesture.Manual()
    .enabled(Platform.OS === 'android')
    .onTouchesDown((event, manager) => {
      if (event.numberOfTouches > 1) manager.activate();
    })
    .onTouchesUp((event, manager) => {
      if (event.numberOfTouches === 0) manager.end();
    });

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      stopGliding();
      from.set(placement());
      startFocal.set({ x: event.focalX, y: event.focalY });
      saidLimit.set(from.get().scale >= MAX_SCALE);
    })
    .onUpdate((event) => {
      const next = Math.min(MAX_SCALE, Math.max(0.8, from.get().scale * event.scale));
      const focal = { x: event.focalX, y: event.focalY };
      const offset = zoomAround(from.get(), next, startFocal.get(), focal, frame);
      scale.set(next);
      x.set(offset.x);
      y.set(offset.y);
      if (next < MAX_SCALE || saidLimit.get()) return;
      saidLimit.set(true);
      haptics.limit();
    })
    .onEnd(() => {
      const now = placement();
      if (!onPinched) settleTo(now, now.scale < ZOOMED_FROM ? 1 : now.scale);
      else if (now.scale > ZOOMED_FROM) scheduleOnRN(onPinched, now);
      else springBack();
    });

  const doubleTap = Gesture.Tap()
    .enabled(!onPinched)
    .numberOfTaps(2)
    .maxDistance(TAP_DISTANCE)
    .onEnd((event) => {
      if (scale.get() > ZOOMED_FROM) settleTo({ x: 0, y: y.get() / scale.get() }, 1);
      else {
        const point = { x: event.x, y: event.y - y.get() };
        settleTo(lineStart(point, DOUBLE_TAP_SCALE, frame, room), DOUBLE_TAP_SCALE);
      }
    });

  const tap = Gesture.Tap()
    .maxDistance(TAP_DISTANCE)
    .onEnd(() => scheduleOnRN(onTap));

  const drag = Gesture.Pan()
    .enabled(zoomed)
    .averageTouches(true)
    .onBegin(stopGliding)
    .onStart(() => from.set(placement()))
    .onUpdate((event) => {
      const moved = {
        x: from.get().x + event.translationX,
        y: from.get().y + event.translationY,
      };
      const offset = clampOffset(moved, scale.get(), frame, room);
      x.set(offset.x);
      y.set(offset.y);
    })
    .onEnd((event) => {
      // A pinch that ends together with this drag settles the page itself.
      if (event.numberOfPointers > 1) return;
      const range = offsetRange(scale.get(), frame, room);
      gliding.set(true);
      x.set(withDecay({ velocity: event.velocityX, clamp: range.x }));
      y.set(withDecay({ velocity: event.velocityY, clamp: range.y }));
    });

  // At full width: a long page scrolls, and pulling down from the top goes back.
  const pullDown = Gesture.Pan()
    .enabled(!zoomed)
    .maxPointers(1)
    .activeOffsetY(scrolls ? [-12, 12] : 16)
    .failOffsetX([-16, 16])
    .onBegin(stopGliding)
    .onStart((event) => {
      from.set(placement());
      pulling.set(!scrolls || (event.translationY > 0 && y.get() > -1));
      pulledFar.set(false);
    })
    .onUpdate((event) => {
      if (!pulling.get()) {
        const moved = { x: 0, y: from.get().y + event.translationY };
        y.set(clampOffset(moved, 1, frame, room).y);
        return;
      }
      const pulled = Math.max(0, event.translationY);
      x.set(event.translationX * 0.6);
      y.set(pulled);
      scale.set(1 - Math.min(0.18, pulled / 1600));
      const far = pulled > DISMISS_DISTANCE;
      if (far === pulledFar.get()) return;
      pulledFar.set(far);
      haptics.tick();
    })
    .onEnd((event) => {
      if (!pulling.get()) {
        gliding.set(true);
        y.set(withDecay({ velocity: event.velocityY, clamp: offsetRange(1, frame, room).y }));
      } else if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onDismiss);
      } else springBack();
    });
  if (!scrolls) pullDown.failOffsetY(-16);

  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  const place = {
    left: frame.centerX - frame.width / 2,
    top: frame.centerY - frame.height / 2,
    width: frame.width,
    height: frame.height,
  };

  return (
    <GestureDetector
      gesture={Gesture.Simultaneous(
        twoFingers,
        pinch,
        drag,
        pullDown,
        Gesture.Exclusive(doubleTap, tap)
      )}>
      <View collapsable={false} style={{ width: screen.width, height: '100%' }}>
        <Animated.View style={[styles.page, place, moving]}>
          <SharedPageImage
            document={document}
            index={index}
            uri={uri}
            width={frame.width}
            full
            still={!current}
          />
          {sharpUri && !leaving && (
            <Image
              cachePolicy="memory"
              source={{ uri: sharpUri }}
              contentFit={index === 0 ? 'cover' : 'contain'}
              contentPosition={index === 0 ? 'top' : 'center'}
              // Decoding at the page's size on screen would look soft once zoomed.
              allowDownscaling={false}
              style={styles.sharp}
            />
          )}
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Page ${index + 1} of ${Math.max(1, document.pageCount)}`}
            style={StyleSheet.absoluteFill}
          />
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // No background: it would stay behind while the page moves to another screen.
  page: { position: 'absolute' },
  sharp: { ...StyleSheet.absoluteFill, borderRadius: radius.paper },
});
