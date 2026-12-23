import { cubicBezier, Easing, ReduceMotion, SharedTransition } from 'react-native-reanimated';

const curve = [0.32, 0.72, 0, 1] as const;

export const motion = {
  /** Screens, folders and pages moving together. */
  page: 480,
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
/** For the panel that carries a folder's list: the list fades instead of popping in. */
export const panelTransition = moveTogether().fadeContent({
  fadeOut: { end: 0.35 },
  fadeIn: { duration: 160 },
});
