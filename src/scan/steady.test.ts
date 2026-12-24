import { moved } from './test-corners';
import { nextSteady, pictureTaken, unsteady, type Steady } from './steady';

const SIZE = 1000;
const page = moved(0);

/** Shows the same corners every 50 ms from `from` to `to`. */
function hold(state: Steady, corners: typeof page | undefined, from: number, to: number) {
  for (let now = from; now <= to; now += 50) state = nextSteady(state, corners, now, SIZE);
  return state;
}

test('a page held still for 900 ms is ready', () => {
  expect(hold(unsteady, page, 0, 450).progress).toBeCloseTo(0.5);
  expect(hold(unsteady, page, 0, 850).progress).toBeLessThan(1);
  expect(hold(unsteady, page, 0, 900).progress).toBe(1);
});

test('a hand that shakes a little still counts as still', () => {
  let state = unsteady;
  for (let now = 0; now <= 900; now += 50) state = nextSteady(state, moved(now % 100 ? 12 : 0), now, SIZE);
  expect(state.progress).toBe(1);
});

test('moving starts the wait again', () => {
  const state = nextSteady(hold(unsteady, page, 0, 800), moved(60), 850, SIZE);
  expect(state.progress).toBe(0);
});

test('drifting slowly is moving', () => {
  let state = unsteady;
  for (let now = 0; now <= 900; now += 50) state = nextSteady(state, moved(now / 10), now, SIZE);
  expect(state.progress).toBeLessThan(1);
});

test('one missed frame does not start the wait again, but losing the page does', () => {
  const held = hold(unsteady, page, 0, 500);
  expect(nextSteady(nextSteady(held, undefined, 550, SIZE), page, 600, SIZE).progress).toBeCloseTo(600 / 900);
  expect(hold(held, undefined, 550, 850).progress).toBe(0);
});

test('the same page is not taken twice', () => {
  const taken = pictureTaken(hold(unsteady, page, 0, 900));
  expect(hold(taken, page, 950, 4000).progress).toBe(0);
});

test('the next page is taken once it is put down in another place', () => {
  const taken = pictureTaken(hold(unsteady, page, 0, 900));
  expect(hold(taken, moved(130), 950, 1900).progress).toBe(1);
});

test('the next page is taken when the first was carried away, even in the same place', () => {
  const taken = pictureTaken(hold(unsteady, page, 0, 900));
  const away = hold(taken, undefined, 950, 1400);
  expect(hold(away, page, 1450, 2400).progress).toBe(1);
});

test('a page lost for a moment after its picture is still the same page', () => {
  const taken = pictureTaken(hold(unsteady, page, 0, 900));
  const blink = hold(taken, undefined, 950, 1150);
  expect(hold(blink, page, 1200, 3000).progress).toBe(0);
});
