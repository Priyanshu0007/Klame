import { Image } from 'expo-image';
import { useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SharedPageImage } from '@/components/page-image';
import type { VaultDocument } from '@/store/types';
import { paper, radius } from '@/theme';

import { usePageUri } from './use-page-uri';
import { clampOffset, zoomAround, type PageFrame } from './zoom';

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
/** Below this a pinch counts as closing the zoom. */
const ZOOMED_FROM = 1.15;
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

const settle = { duration: 380, dampingRatio: 1 } as const;

type Props = {
  document: VaultDocument;
  index: number;
  frame: PageFrame;
  onZoomChange: (zoomed: boolean) => void;
  /** Called when the page is pulled down far or fast enough. */
  onDismiss: () => void;
};

/** One page: pinch or double tap to zoom, drag to move around, pull down to go back. */
export function ZoomablePage({ document, index, frame, onZoomChange, onDismiss }: Props) {
  const screen = useWindowDimensions();
  const [zoomed, setZoomed] = useState(false);
  // Stays on after the first zoom, so zooming in again is sharp at once.
  const [sharp, setSharp] = useState(false);
  const uri = usePageUri(document, index, sharp);

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const start = useSharedValue({ x: 0, y: 0, scale: 1 });
  const startFocal = useSharedValue({ x: 0, y: 0 });

  const reportZoom = (next: boolean) => {
    setZoomed(next);
    if (next) setSharp(true);
    onZoomChange(next);
  };

  const settleTo = (target: { x: number; y: number }, nextScale: number) => {
    'worklet';
    const isZoomed = nextScale > 1;
    const offset = isZoomed ? clampOffset(target, nextScale, frame, screen) : { x: 0, y: 0 };
    x.set(withSpring(offset.x, settle));
    y.set(withSpring(offset.y, settle));
    scale.set(withSpring(nextScale, settle));
    scheduleOnRN(reportZoom, isZoomed);
  };

  const rememberStart = () => {
    'worklet';
    start.set({ x: x.get(), y: y.get(), scale: scale.get() });
  };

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
      rememberStart();
      startFocal.set({ x: event.focalX, y: event.focalY });
    })
    .onUpdate((event) => {
      const next = Math.min(MAX_SCALE, Math.max(0.8, start.get().scale * event.scale));
      const focal = { x: event.focalX, y: event.focalY };
      const offset = zoomAround(start.get(), next, startFocal.get(), focal, frame);
      scale.set(next);
      x.set(offset.x);
      y.set(offset.y);
    })
    .onEnd(() => {
      const current = scale.get();
      settleTo({ x: x.get(), y: y.get() }, current < ZOOMED_FROM ? 1 : current);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      if (scale.get() > 1) {
        settleTo({ x: 0, y: 0 }, 1);
        return;
      }
      const point = { x: event.x, y: event.y };
      const from = { x: 0, y: 0, scale: 1 };
      settleTo(zoomAround(from, DOUBLE_TAP_SCALE, point, point, frame), DOUBLE_TAP_SCALE);
    });

  const drag = Gesture.Pan()
    .enabled(zoomed)
    .averageTouches(true)
    .onStart(rememberStart)
    .onUpdate((event) => {
      const moved = {
        x: start.get().x + event.translationX,
        y: start.get().y + event.translationY,
      };
      const offset = clampOffset(moved, scale.get(), frame, screen);
      x.set(offset.x);
      y.set(offset.y);
    });

  const pullDown = Gesture.Pan()
    .enabled(!zoomed)
    .maxPointers(1)
    .activeOffsetY(16)
    .failOffsetY(-16)
    .failOffsetX([-16, 16])
    .onUpdate((event) => {
      const pulled = Math.max(0, event.translationY);
      x.set(event.translationX * 0.6);
      y.set(pulled);
      scale.set(1 - Math.min(0.18, pulled / 1600));
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onDismiss);
        return;
      }
      x.set(withSpring(0, settle));
      y.set(withSpring(0, settle));
      scale.set(withSpring(1, settle));
    });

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
    <GestureDetector gesture={Gesture.Simultaneous(twoFingers, pinch, drag, pullDown, doubleTap)}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Page ${index + 1} of ${Math.max(1, document.pageCount)}`}
        collapsable={false}
        style={{ width: screen.width, height: '100%' }}>
        <Animated.View style={[styles.page, place, moving]}>
          {index === 0 && <SharedPageImage document={document} width={frame.width} full />}
          {(index > 0 || sharp) && uri && (
            <Image
              cachePolicy="memory"
              source={{ uri }}
              contentFit={index === 0 ? 'cover' : 'contain'}
              contentPosition={index === 0 ? 'top' : 'center'}
              // Decoding at the page's size on screen would look soft once zoomed.
              allowDownscaling={!sharp}
              style={styles.image}
            />
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // No background: it would stay behind while the page flies back to its list.
  page: { position: 'absolute' },
  image: { ...StyleSheet.absoluteFill, backgroundColor: paper, borderRadius: radius.paper },
});
