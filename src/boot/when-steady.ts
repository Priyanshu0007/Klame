/** A frame that took longer than this kept the one before it on the screen for too long. */
const LATE = 34;
/** In a row, before the phone counts as keeping up. */
const STEADY_FRAMES = 3;
/** A phone that never keeps up should not be waited for. */
const LONGEST_WAIT = 600;

/**
 * Runs `begin` on the UI thread once frames come on time. The first ones after the splash screen
 * can take long, and a movement that has started by then would skip what it was meant to show.
 */
export function whenSteady(begin: () => void) {
  'worklet';
  let first = 0;
  let last = 0;
  let steady = 0;
  requestAnimationFrame(function look(now) {
    if (first === 0) first = now;
    else steady = now - last > LATE ? 0 : steady + 1;
    last = now;
    if (steady >= STEADY_FRAMES || now - first > LONGEST_WAIT) begin();
    else requestAnimationFrame(look);
  });
}
