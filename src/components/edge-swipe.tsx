import type { ReactElement } from 'react';
import { Platform } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

import { edgeWidth } from '@/theme';

type Props = {
  enabled?: boolean;
  /** Sideways scrolling that has to wait until a touch turns out not to be an edge swipe. */
  over?: GestureType;
  onBack: () => void;
  /** The screen's outer view. */
  children: ReactElement;
};

/**
 * Swiping in from the left edge goes back on iOS, with the same movement as the Back button. The
 * stack's own swipe makes the shared views jump: it reports its progress as 0 and then 1 on screens
 * with their own animation. Android has a system gesture for this.
 */
export function EdgeSwipe({ enabled = true, over, onBack, children }: Props) {
  if (Platform.OS !== 'ios') return children;

  const swipe = Gesture.Pan()
    .enabled(enabled)
    .maxPointers(1)
    .hitSlop({ left: 0, width: edgeWidth })
    .activeOffsetX(16)
    .failOffsetX(-8)
    .failOffsetY([-24, 24])
    .onStart(() => scheduleOnRN(onBack));
  if (over) swipe.blocksExternalGesture(over);

  return <GestureDetector gesture={swipe}>{children}</GestureDetector>;
}
