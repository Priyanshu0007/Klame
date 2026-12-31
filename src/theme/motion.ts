import { cubicBezier, Easing, ReduceMotion, SharedTransition } from 'react-native-reanimated';

/** Keeps the largest step between two frames small, and does not crawl at the end. */
const curve = [0.3, 0.3, 0.2, 1] as const;

export const motion = {
  /** Pages moving from one screen to another. */
  page: 420,
  /** A screen's own controls, shown once the shared views have landed. */
  settle: 180,
  press: 120,
  /** The other folders closing the gap that a deleted one leaves, or making room for one. */
  reflow: 340,
  toast: 260,
  /** The folder on the splash screen becoming the first one on Home. */
  boot: 720,
} as const;

export const pageEasing = Easing.bezier(...curve);
/** For things that come and go. Most of the way is done at once. */
export const arriveEasing = Easing.bezier(0.23, 1, 0.32, 1);
/** Lets the folder on the splash screen be recognised before it goes. */
export const bootEasing = Easing.bezier(0.6, 0, 0.15, 1);
export const pageCurve = cubicBezier(...curve);
export const pressCurve = cubicBezier(0.23, 1, 0.32, 1);

/** A page moving between a list, a document and the reading view. */
export const pageTransition = SharedTransition.duration(motion.page)
  .easing(pageEasing)
  .reduceMotion(ReduceMotion.System);

/**
 * A folder opening and closing. Springs, because going back halfway has to turn the folder around
 * without a stop. Neither bounces, as nothing threw the folder.
 */
export const folderSpring = {
  open: { duration: 400, dampingRatio: 1 },
  close: { duration: 340, dampingRatio: 1 },
} as const;
