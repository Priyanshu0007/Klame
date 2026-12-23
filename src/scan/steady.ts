import type { PageCorners } from 'page-scanner';

import { largestMove } from './corners';

/** How long a page has to be still before its picture is taken. */
const HOLD = 900;
/** A page may be missing this long, because single frames can be blurred. */
const BLINK = 250;
/** Missing for this long after its picture, a page has been carried away. */
const GONE = 400;
/** Shares of the screen. A hand is never quite still, and a new page is never quite where the last was. */
const STILL = 0.02;
const ELSEWHERE = 0.12;

export type Steady = {
  /** Where the page has been still, or where it was when its picture was taken. */
  corners?: PageCorners;
  since: number;
  /** When the page was last in sight. */
  seen: number;
  /** Its picture has been taken, so it waits for another page. */
  taken: boolean;
  /** From 0 to 1. The picture is taken at 1. */
  progress: number;
};

export const unsteady: Steady = { since: 0, seen: 0, taken: false, progress: 0 };

/** `corners` and `size` are both in points on the screen. */
export function nextSteady(state: Steady, corners: PageCorners | undefined, now: number, size: number): Steady {
  if (!corners) {
    const missing = now - state.seen;
    return missing >= (state.taken ? GONE : BLINK) ? { ...unsteady, seen: state.seen } : state;
  }
  const move = state.corners ? largestMove(state.corners, corners) / size : Infinity;
  if (state.taken && move <= ELSEWHERE) return { ...state, seen: now };
  if (state.taken || move > STILL) return { corners, since: now, seen: now, taken: false, progress: 0 };
  return { ...state, seen: now, progress: Math.min(1, (now - state.since) / HOLD) };
}

export const pictureTaken = (state: Steady): Steady => ({ ...state, taken: true, progress: 0 });
