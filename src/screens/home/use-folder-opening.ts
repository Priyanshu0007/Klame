import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { PixelRatio, Platform, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useBackButton } from '@/hooks/use-back-button';
import { folderSpring } from '@/theme';
import { listenToFolder, type ListPlace } from '@/utils/open-folder';

import { folderFrame } from './folder-geometry';

/** The rest is a few slow points, in which building the folder's screen cannot be seen. */
const NEARLY_LANDED = 0.97;
/** Close enough to the end that no pixel moves any more when the screens change places. */
const LANDED = 0.998;
const SHUT = 0.0005;
/** The longest to wait for the folder's screen to draw its files. */
const READY_WAIT = 400;
/** iOS blends the old screen out for a moment, even without an animation. */
const SWAP_FRAMES = Platform.OS === 'ios' ? 4 : 2;

const folderHref = (id: string) => ({ pathname: '/(home)/folder/[id]', params: { id } }) as const;

type Opening = {
  id: string;
  /** `landed` is while the folder's own screen is in front. */
  phase: 'opening' | 'landed' | 'closing';
  /** The movement is over, but the folder's screen may still be drawing. */
  arrived?: boolean;
};

type Drawer = {
  ids: string[];
  /** The distance between the tops of two folders. */
  step: number;
  height: number;
  /** How much of a folder shows above the one in front of it. */
  visible: (index: number) => number;
  scrollY: SharedValue<number>;
};

/**
 * Opens a folder in place, then swaps in the folder's own screen, which looks the same. Closing is
 * the reverse. `open` is the only thing that animates; everything on Home that moves follows it.
 */
export function useFolderOpening({ ids, step, height, visible, scrollY }: Drawer) {
  const router = useRouter();
  const navigation = useNavigation();
  const reducedMotion = useReducedMotion();
  const window = useWindowDimensions();
  const [current, setCurrent] = useState<Opening | null>(null);
  const [place, setPlace] = useState<ListPlace>();
  const [headerHeights, setHeaderHeights] = useState<Record<string, number>>({});
  /** A folder tapped while another one was closing. */
  const next = useRef<string | null>(null);

  const open = useSharedValue(0);
  const headerHeight = useSharedValue(0);
  const listTop = useSharedValue(0);

  const openIndex = current ? ids.indexOf(current.id) : -1;
  const shown = openIndex < 0 ? 0 : visible(openIndex);
  const cardTop = useDerivedValue(() => listTop.get() + openIndex * step - scrollY.get());
  const frame = useDerivedValue(() =>
    folderFrame(
      open.get(),
      { top: cardTop.get(), height, visible: shown },
      { width: window.width, height: window.height, headerHeight: headerHeight.get() }
    )
  );
  const push = useDerivedValue(() => frame.get().push);

  const openFolder = (id: string) => {
    if (reducedMotion) {
      router.navigate(folderHref(id));
    } else if (!current || current.id === id) {
      setPlace(undefined);
      setCurrent({ id, phase: 'opening' });
    } else if (current.phase === 'closing') {
      // One folder moves at a time. This one starts when the other is shut.
      next.current = id;
    }
  };

  const close = () => setCurrent((was) => was && { ...was, phase: 'closing' });

  // Starts once the folder is drawn over its card, so its first step is not a jump.
  const phase = current?.phase;
  const measured = current ? headerHeights[current.id] : undefined;
  useEffect(() => {
    if (measured === undefined) return;
    headerHeight.set(PixelRatio.roundToNearestPixel(measured));
    if (phase === 'opening') open.set(withSpring(1, folderSpring.open));
    if (phase === 'closing') open.set(withSpring(0, folderSpring.close));
  }, [phase, measured, open, headerHeight]);

  // Turning back halfway leaves a folder's screen built, so more than one can be ready.
  const [readyIds, setReadyIds] = useState<string[]>([]);

  // Builds the folder's screen out of sight, or its list would be blank for a moment.
  const prepare = () => {
    if (current?.phase === 'opening') router.prefetch(folderHref(current.id));
  };

  const arrive = () =>
    setCurrent((was) => (was?.phase === 'opening' ? { ...was, arrived: true } : was));

  const land = useEffectEvent(() => {
    if (!current) return;
    // Another tab was tapped on the way.
    if (!navigation.isFocused()) {
      open.set(0);
      setCurrent(null);
      return;
    }
    setCurrent({ id: current.id, phase: 'landed' });
    router.navigate(folderHref(current.id));
  });

  const arrived = phase === 'opening' && current?.arrived === true;
  const ready = current !== null && readyIds.includes(current.id);
  useEffect(() => {
    if (!arrived) return;
    // Its pictures come a frame or two after the list.
    const wait = setTimeout(land, ready ? 16 : READY_WAIT);
    return () => clearTimeout(wait);
  }, [arrived, ready]);

  const shut = () => {
    if (current?.phase !== 'closing') return;
    open.set(0);
    setCurrent(next.current ? { id: next.current, phase: 'opening' } : null);
    setPlace(undefined);
    next.current = null;
  };

  useAnimatedReaction(
    () =>
      phase === 'opening' && open.get() > NEARLY_LANDED
        ? open.get() > LANDED
          ? 'arrived'
          : 'near'
        : phase === 'closing' && open.get() < SHUT
          ? 'shut'
          : null,
    (now, before) => {
      if (now === before) return;
      // A slow frame can skip straight to the end.
      if (now === 'near' || (now === 'arrived' && before !== 'near')) scheduleOnRN(prepare);
      if (now === 'arrived') scheduleOnRN(arrive);
      if (now === 'shut') scheduleOnRN(shut);
    }
  );

  useFocusEffect(
    useCallback(() => {
      // Taking the folder's screen away can hold up a frame or two, and the start of the movement
      // would be lost in them. Home looks the same as that screen until then.
      let left = SWAP_FRAMES;
      let frame = requestAnimationFrame(function wait() {
        left -= 1;
        if (left > 0) frame = requestAnimationFrame(wait);
        else setCurrent((was) => (was?.phase === 'landed' ? { ...was, phase: 'closing' } : was));
      });
      return () => cancelAnimationFrame(frame);
    }, [])
  );

  const onClosed = useEffectEvent((id: string, last?: ListPlace) => {
    setReadyIds((was) => was.filter((ready) => ready !== id));
    if (current?.id === id) setPlace(last);
  });
  useEffect(
    () =>
      listenToFolder({
        onReady: (id) => setReadyIds((was) => (was.includes(id) ? was : [...was, id])),
        onClosed,
      }),
    []
  );
  useBackButton(close, phase === 'opening');

  // It would lie over the folder like fog.
  const statusBarFade = useAnimatedStyle(() => ({
    opacity: interpolate(open.get(), [0, 0.3], [1, 0], Extrapolation.CLAMP),
  }));

  return {
    openIndex,
    opening: phase === 'opening' || phase === 'landed',
    open,
    cardTop,
    frame,
    push,
    place,
    statusBarFade,
    openFolder,
    setHeaderHeight: (id: string, value: number) =>
      setHeaderHeights((was) => (was[id] === value ? was : { ...was, [id]: value })),
    onListLayout: ({ nativeEvent }: LayoutChangeEvent) => listTop.set(nativeEvent.layout.y),
  };
}
