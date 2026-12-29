import type { PageCorners } from 'page-scanner';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { haptics } from '@/haptics';
import { cornerNames, moveCorner, moveSide, sideCorners, sideNames, type CornerName, type SideName } from '@/scan/corners';
import { folderInk, motion, paper, radius, touchSize } from '@/theme';

type Point = { x: number; y: number };

/**
 * How far from its middle a handle can be touched. Handles lie in a view that is this much larger
 * than the picture on every side, so a handle's place in the picture is also where its view starts.
 */
export const handleReach = touchSize / 2;

type Props = {
  corners: SharedValue<PageCorners>;
  /** The place on the picture that is being moved, from 0 to 1, for the magnifier. */
  touched: SharedValue<Point>;
  /** 1 while something is being moved. */
  moving: SharedValue<number>;
  width: number;
  height: number;
  color: string;
  /** Stops the corners from moving by themselves. */
  onGrab: () => void;
};

/** Everything that can be dragged: the sides, and the corners on top of them. */
export function Handles(props: Props) {
  return (
    <>
      {sideNames.map((name) => (
        <SideHandle key={name} name={name} {...props} />
      ))}
      {cornerNames.map((name) => (
        <CornerHandle key={name} name={name} {...props} />
      ))}
    </>
  );
}

const grow = { duration: motion.press };

/** Follows a finger from where it was put down, so that nothing jumps to it. */
function useDrag(
  { corners, touched, moving, width, height, onGrab }: Props,
  place: (corners: PageCorners) => Point,
  move: (start: PageCorners, by: Point) => PageCorners
) {
  const start = useSharedValue<PageCorners | null>(null);
  const held = useSharedValue(0);
  /** Said once in a drag, or a finger resting where the page would fold would say it over and over. */
  const saidLimit = useSharedValue(false);

  const drag = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .hitSlop(6)
    .onBegin(() => {
      onGrab();
      start.set(corners.get());
      touched.set(place(corners.get()));
      held.set(withTiming(1, grow));
      moving.set(withTiming(1, grow));
      saidLimit.set(false);
      haptics.grab();
    })
    .onUpdate((event) => {
      const from = start.get();
      if (!from) return;
      const next = move(from, { x: event.translationX / width, y: event.translationY / height });
      // The start comes back when the page would fold. Then it stays as it was last.
      if (next !== from) corners.set(next);
      else if (!saidLimit.get()) {
        saidLimit.set(true);
        haptics.limit();
      }
      touched.set(place(corners.get()));
    })
    .onFinalize(() => {
      start.set(null);
      held.set(withTiming(0, grow));
      moving.set(withTiming(0, grow));
    });

  return { drag, held };
}

const cornerLabels: Record<CornerName, string> = {
  topLeft: 'Top left corner',
  topRight: 'Top right corner',
  bottomRight: 'Bottom right corner',
  bottomLeft: 'Bottom left corner',
};

/** One step for those who cannot drag, as a share of the picture. */
const STEP = 0.02;
const steps: Record<string, Point & { label: string }> = {
  up: { x: 0, y: -STEP, label: 'Move up' },
  down: { x: 0, y: STEP, label: 'Move down' },
  left: { x: -STEP, y: 0, label: 'Move left' },
  right: { x: STEP, y: 0, label: 'Move right' },
};

function CornerHandle({ name, ...props }: Props & { name: CornerName }) {
  const { corners, width, height, color } = props;
  const place = (all: PageCorners) => {
    'worklet';
    return all[name];
  };
  const { drag, held } = useDrag(props, place, (start, by) => {
    'worklet';
    return moveCorner(start, name, { x: start[name].x + by.x, y: start[name].y + by.y });
  });

  const position = useAnimatedStyle(() => {
    const { x, y } = corners.get()[name];
    return { transform: [{ translateX: x * width }, { translateY: y * height }] };
  });
  // It gets out of the way while the magnifier shows what is under it.
  const knob = useAnimatedStyle(() => ({
    opacity: 1 - held.get() * 0.55,
    transform: [{ scale: 1 + held.get() * 0.35 }],
  }));

  const nudge = (action: string) => {
    const step = steps[action];
    if (!step) return;
    const now = corners.get();
    const next = moveCorner(now, name, { x: now[name].x + step.x, y: now[name].y + step.y });
    corners.set(next);
    const percent = (share: number) => Math.round(share * 100);
    AccessibilityInfo.announceForAccessibility(
      `${percent(next[name].x)} percent across, ${percent(next[name].y)} percent down`
    );
  };

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={cornerLabels[name]}
        accessibilityActions={Object.entries(steps).map(([action, { label }]) => ({ name: action, label }))}
        onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName)}
        style={[styles.handle, position]}>
        <Animated.View style={[styles.corner, { borderColor: color }, knob]} />
      </Animated.View>
    </GestureDetector>
  );
}

function SideHandle({ name, ...props }: Props & { name: SideName }) {
  const { corners, width, height } = props;
  const [first, second] = sideCorners[name];
  const middle = (all: PageCorners) => {
    'worklet';
    return { x: (all[first].x + all[second].x) / 2, y: (all[first].y + all[second].y) / 2 };
  };
  const { drag, held } = useDrag(props, middle, (start, by) => {
    'worklet';
    return moveSide(start, name, by);
  });

  const position = useAnimatedStyle(() => {
    const all = corners.get();
    const { x, y } = middle(all);
    const angle = Math.atan2((all[second].y - all[first].y) * height, (all[second].x - all[first].x) * width);
    return {
      transform: [
        { translateX: x * width },
        { translateY: y * height },
        { rotate: `${angle}rad` },
      ],
    };
  });
  const bar = useAnimatedStyle(() => ({ transform: [{ scale: 1 + held.get() * 0.25 }] }));

  return (
    <GestureDetector gesture={drag}>
      {/* The corners do everything that the sides do, one step at a time. */}
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.handle, position]}>
        <Animated.View style={[styles.side, bar]} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  handle: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: touchSize,
    height: touchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    width: 26,
    height: 26,
    borderRadius: radius.round,
    borderWidth: 3,
    backgroundColor: folderInk,
    boxShadow: '0 1px 5px rgba(10, 13, 17, 0.5)',
  },
  side: {
    width: 30,
    height: 10,
    borderRadius: radius.round,
    backgroundColor: paper,
    borderWidth: 2,
    borderColor: folderInk,
  },
});
