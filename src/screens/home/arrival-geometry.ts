import { FRONT_TOP } from './folder-geometry';

/** How wide `app.json` draws the splash image, in points. */
export const SPLASH_WIDTH = 200;
/** The splash image is a square with this many units on a side. */
export const SPLASH_UNITS = 1024;
/** The front of the folder in the splash image, in its own units. */
export const splashFront = { left: 240, top: 462, width: 544.5, height: 295, corner: 50 } as const;

const POINT = SPLASH_WIDTH / SPLASH_UNITS;
/** When the paper and the old back are out of sight, and the tab and the pages start to come up. */
const TUCKED = 0.4;

type Card = { left: number; top: number; width: number; height: number; corner: number };

export type ArrivalFrame = ReturnType<typeof arrivalFrame>;

/**
 * The first folder on its way from the splash screen to its place on Home. `progress` goes from 0,
 * where its front lies exactly on the one in the splash image, to 1, the card at rest.
 *
 * `x`, `y` and `scale` move the whole card, measured from its top left corner. The rest is inside
 * the card, before it is scaled.
 */
export function arrivalFrame(
  progress: number,
  card: Card,
  screen: { width: number; height: number }
) {
  'worklet';
  const between = (from: number, to: number) => from + (to - from) * progress;
  const share = (from: number, to: number) =>
    Math.min(Math.max((progress - from) / (to - from), 0), 1);

  const small = (splashFront.width * POINT) / card.width;
  const left = screen.width / 2 + (splashFront.left - SPLASH_UNITS / 2) * POINT;
  const top = screen.height / 2 + (splashFront.top - SPLASH_UNITS / 2) * POINT;
  return {
    x: between(left - card.left, 0),
    y: between(top - FRONT_TOP * small - card.top, 0),
    scale: between(small, 1),
    corner: between((splashFront.corner * POINT) / small, card.corner),
    /** The front in the splash image is taller for its width than the one on the card. */
    extraHeight: between((splashFront.height * POINT) / small - (card.height - FRONT_TOP), 0),
    /** From 0, sticking out as in the splash image, to 1, all of it behind the front. */
    tucked: share(0, TUCKED),
    /** From 0, all of it behind the front, to 1, the card's tab and pages at rest. */
    raised: share(TUCKED, 1),
    /** How much of the folder's own colour the front has. */
    colored: share(TUCKED / 2, 0.65),
    /** How much the words on the folder show. */
    labelled: share(0.5, 0.95),
  };
}

/**
 * How far a folder in front of the first one still has to rise. They start below the screen, fanned
 * out, and close up on the way.
 */
export function riseLeft(progress: number, index: number, firstTop: number, screenHeight: number) {
  'worklet';
  return (1 - progress) * Math.max(0, screenHeight - firstTop) * (1 + (index - 1) * 0.3);
}
