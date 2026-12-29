import { useWindowDimensions } from 'react-native';
import {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { useBoot } from '@/boot';
import { radius } from '@/theme';

import { arrivalFrame, riseLeft, type ArrivalFrame } from './arrival-geometry';
import { CARD_MARGIN } from './folder-card';

type List = {
  /** The top of the first folder. */
  listTop: SharedValue<number>;
  /** The distance between the tops of two folders. */
  step: number;
  height: number;
};

/** What a folder needs to find its way to its place. */
export type Arrival = {
  frame: SharedValue<ArrivalFrame>;
  /** How far the folder at `index` still has to rise. The first one follows `frame` instead. */
  left: (index: number) => number;
};

/** Home taking over from the splash screen, whose folder becomes the first one in the list. */
export function useArrival({ listTop, step, height }: List) {
  const { arriving, progress, start } = useBoot();
  const window = useWindowDimensions();

  const frame = useDerivedValue(() =>
    arrivalFrame(
      progress.get(),
      {
        left: CARD_MARGIN,
        top: listTop.get(),
        width: window.width - CARD_MARGIN * 2,
        height,
        corner: radius.folder,
      },
      { width: window.width, height: window.height }
    )
  );

  const header = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.45, 0.95], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(progress.get(), [0.35, 1], [16, 0], 'clamp') }],
  }));

  const left = (index: number) => {
    'worklet';
    return riseLeft(progress.get(), index, listTop.get() + step, window.height);
  };

  const arrival: Arrival | undefined = arriving ? { frame, left } : undefined;
  return {
    arrival,
    header,
    /** Call this once the list has its place. The folder is drawn over the splash one by then. */
    onListPlaced: () => {
      if (arriving) requestAnimationFrame(() => requestAnimationFrame(start));
    },
  };
}
