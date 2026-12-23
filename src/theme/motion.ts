import { cubicBezier, Easing, ReduceMotion, SharedTransition } from 'react-native-reanimated';

/** Keeps the largest step between two frames small, and does not crawl at the end. */
const curve = [0.3, 0.3, 0.2, 1] as const;

export const motion = {
  /** Screens, folders and pages moving together. */
  page: 420,
  /** A screen's own controls, shown once the shared views have landed. */
  settle: 180,
  press: 120,
} as const;

export const pageEasing = Easing.bezier(...curve);
export const pageCurve = cubicBezier(...curve);
export const pressCurve = cubicBezier(0.23, 1, 0.32, 1);

const moveTogether = () =>
  SharedTransition.duration(motion.page).easing(pageEasing).reduceMotion(ReduceMotion.System);

export const pageTransition = moveTogether();
/**
 * For a view that is in the same place on both screens. Reanimated ends a move between equal places
 * at once, so this waits in place, above the views that do move.
 */
export const holdTransition = SharedTransition.duration(1).delay(motion.page);
/** For a pair of views with different text: one fades out on the way, the other in on landing. */
export const crossfadeTransition = moveTogether().fadeContent({
  fadeOut: { end: 0.35 },
  fadeIn: { duration: 160 },
});
