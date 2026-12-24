import { pageScanner, type PageCorners } from 'page-scanner';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import type { CameraRef } from 'react-native-vision-camera';

import { areaOf, clockwise, cornerNames } from '@/scan/corners';
import { nextSteady, pictureTaken, unsteady } from '@/scan/steady';

/** Longer than the time between two results, so the outline glides from one to the next. */
const GLIDE = { duration: 110, easing: Easing.linear };
const FADE = { duration: 160 };
/** The outline stays this long when the page is lost, because single frames can be blurred. */
const LINGER = 250;

/**
 * The share of the viewfinder that a page has to cover before its picture is taken by itself. What
 * is smaller could be something else in the room, and would not be sharp enough to read.
 */
const CLOSE_ENOUGH = 0.12;

export type Sight = 'nothing' | 'far' | 'page' | 'taken';

type Options = {
  /** False while plain photos are taken. */
  finding: boolean;
  /** The page being taken again. It counts as a new one, though it is likely in the same place. */
  retake?: string;
  /** Reports a page that has been still for long enough. */
  auto: boolean;
  /** The viewfinder in points. */
  width: number;
  height: number;
  onStill: () => void;
};

/** The camera keeps one output for as long as it is open, while its listener changes with every drawing. */
function createFinder() {
  let listener: ((corners?: PageCorners) => void) | undefined;
  return {
    output: pageScanner.createFinder((corners) => listener?.(corners)),
    listen(next: NonNullable<typeof listener>) {
      listener = next;
    },
  };
}

/** Follows the page in front of the camera. The outline moves on the UI thread between results. */
export function usePageFinder(camera: RefObject<CameraRef | null>, options: Options) {
  const { finding, retake, auto, width, height, onStill } = options;
  /** The x and y of each corner in the viewfinder, clockwise from the top left. */
  const outline = useSharedValue<number[]>([0, 0, 0, 0, 0, 0, 0, 0]);
  const shown = useSharedValue(0);
  const progress = useSharedValue(0);
  const [sight, setSight] = useState<Sight>('nothing');
  const steady = useRef(unsteady);
  const last = useRef<PageCorners>(undefined);
  const seen = useRef(0);
  const [finder] = useState(createFinder);

  const inView = (corners: PageCorners) => {
    try {
      const points = cornerNames.map((name) => camera.current!.convertCameraPointToViewPoint(corners[name]));
      return clockwise(points, last.current);
    } catch {
      // The preview is not ready yet, or has just gone.
      return undefined;
    }
  };

  const see = (found?: PageCorners) => {
    // One more result can arrive after the finder was turned off.
    if (!finding) return;
    const now = performance.now();
    const corners = found && inView(found);
    const close = corners !== undefined && areaOf(corners) >= CLOSE_ENOUGH * width * height;
    const wasReady = steady.current.progress === 1;
    steady.current = nextSteady(steady.current, close ? corners : undefined, now, Math.hypot(width, height));
    const { taken, progress: still } = steady.current;

    if (corners) {
      seen.current = now;
      const points = cornerNames.flatMap((name) => [corners[name].x, corners[name].y]);
      // A page that has just come into view appears in its place, rather than flying there.
      outline.set(last.current ? withTiming(points, GLIDE) : points);
      if (!last.current) shown.set(withTiming(1, FADE));
      last.current = corners;
    } else if (last.current && now - seen.current > LINGER) {
      last.current = undefined;
      shown.set(withTiming(0, FADE));
    }

    progress.set(withTiming(auto ? still : 0, GLIDE));
    setSight(taken ? 'taken' : !last.current ? 'nothing' : close ? 'page' : 'far');
    if (auto && still === 1 && !wasReady) onStill();
  };

  useEffect(() => {
    finder.listen(see);
  });

  useEffect(() => {
    if (!finding) return;
    pageScanner.finding = true;
    return () => {
      pageScanner.finding = false;
      last.current = undefined;
      shown.set(withTiming(0, FADE));
      progress.set(withTiming(0, FADE));
      setSight('nothing');
      // A page that has its picture keeps it, or coming back would take the same one again.
      if (!steady.current.taken) steady.current = unsteady;
    };
  }, [finding, progress, shown]);

  useEffect(() => {
    if (retake) steady.current = unsteady;
  }, [retake]);

  return {
    output: finder.output,
    outline,
    shown,
    progress,
    sight,
    /** The corners in the viewfinder right now, if there is a page. */
    current: () => last.current,
    /** Waits for another page before anything is still again. */
    taken: () => {
      steady.current = pictureTaken(steady.current);
      progress.set(withTiming(0, FADE));
    },
    /** Waits for the page to be still again, after a picture that could not be taken. */
    startOver: () => {
      steady.current = unsteady;
    },
  };
}
