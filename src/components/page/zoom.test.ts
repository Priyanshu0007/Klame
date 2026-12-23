import { clampOffset, fitToWidth, lineStart, nextStep, samePlace, zoomAround } from './zoom';

const frame = { width: 300, height: 400, centerX: 195, centerY: 320 };
const room = { left: 0, right: 390, top: 100, bottom: 760 };

test('the point under the fingers stays put while zooming', () => {
  const focal = { x: 250, y: 200 };
  const start = { x: 0, y: 0, scale: 1 };
  const next = zoomAround(start, 2, focal, focal, frame);
  // Page point that was under the fingers, before and after.
  const before = focal.x - frame.centerX;
  expect(frame.centerX + next.x + before * 2).toBeCloseTo(focal.x);
  expect(frame.centerY + next.y + (focal.y - frame.centerY) * 2).toBeCloseTo(focal.y);
});

test('moving both fingers drags the page along', () => {
  const next = zoomAround({ x: 0, y: 0, scale: 1 }, 1, { x: 100, y: 100 }, { x: 130, y: 90 }, frame);
  expect(next).toEqual({ x: 30, y: -10 });
});

test('a page narrower than the room is centred', () => {
  expect(clampOffset({ x: 80, y: 0 }, 1.1, frame, room).x).toBe(0);
});

test('a zoomed page cannot be dragged past its edges', () => {
  // 3x: 900 wide, so 255 points hide on each side.
  expect(clampOffset({ x: 999, y: 0 }, 3, frame, room).x).toBe(255);
  expect(clampOffset({ x: -999, y: 0 }, 3, frame, room).x).toBe(-255);
  const top = clampOffset({ x: 0, y: 999 }, 3, frame, room);
  expect(frame.centerY + top.y - (400 * 3) / 2).toBe(room.top);
  const end = clampOffset({ x: 0, y: -999 }, 3, frame, room);
  expect(frame.centerY + end.y + (400 * 3) / 2).toBe(room.bottom);
});

test('a page that fits is as wide as the room and in its middle', () => {
  expect(fitToWidth(390 / 552, room)).toEqual({ width: 390, height: 552, centerX: 195, centerY: 430 });
});

test('a long receipt is as wide as the room and starts at its top', () => {
  const long = fitToWidth(0.25, room);
  expect(long.width).toBe(390);
  expect(long.centerY - long.height / 2).toBe(room.top);
  // It rests at its top, and scrolls to its end.
  expect(clampOffset({ x: 0, y: 50 }, 1, long, room).y).toBe(0);
  expect(long.centerY + clampOffset({ x: 0, y: -9999 }, 1, long, room).y + long.height / 2).toBe(room.bottom);
});

test('a pinched page is in the same place on the next screen', () => {
  const to = { width: 390, height: 520, centerX: 195, centerY: 430 };
  const next = samePlace({ x: 20, y: -30, scale: 2.6 }, frame, to);
  expect(to.width * next.scale).toBeCloseTo(frame.width * 2.6);
  expect(to.centerX + next.x).toBe(frame.centerX + 20);
  expect(to.centerY + next.y).toBe(frame.centerY - 30);
});

test('double tap shows the start of the line when the tapped place still fits', () => {
  const page = fitToWidth(390 / 552, room);
  const left = (x: number, scale: number) => page.centerX + x - (page.width * scale) / 2;
  expect(left(lineStart({ x: 150, y: 400 }, 2, page, room).x, 2)).toBe(room.left);
  // The far side of the page stays under the finger.
  const far = lineStart({ x: 380, y: 400 }, 2, page, room);
  expect(left(far.x, 2)).toBeLessThan(-100);
});

test('the zoom buttons go to the next step from any zoom', () => {
  expect(nextStep(1, 1)).toBe(1.5);
  expect(nextStep(1.7, 1)).toBe(2);
  expect(nextStep(1.7, -1)).toBe(1.5);
  expect(nextStep(1.01, -1)).toBe(1);
  expect(nextStep(4, 1)).toBe(4);
  expect(nextStep(1, -1)).toBe(1);
});
