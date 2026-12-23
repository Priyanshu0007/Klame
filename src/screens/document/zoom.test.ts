import { clampOffset, zoomAround } from './zoom';

const frame = { width: 300, height: 400, centerX: 195, centerY: 320 };
const screen = { width: 390, height: 844 };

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

test('a page narrower than the screen is centred', () => {
  expect(clampOffset({ x: 80, y: 0 }, 1.1, frame, screen).x).toBe(0);
});

test('a zoomed page cannot be dragged past its edges', () => {
  // 3x: 900 wide, so 255 points hide on each side.
  expect(clampOffset({ x: 999, y: 0 }, 3, frame, screen).x).toBe(255);
  expect(clampOffset({ x: -999, y: 0 }, 3, frame, screen).x).toBe(-255);
  const { y } = clampOffset({ x: 0, y: 999 }, 3, frame, screen);
  expect(frame.centerY + y - (400 * 3) / 2).toBe(0);
});
