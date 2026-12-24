import { viewfinderFrame } from './layout';

test('fills the width of a tall phone, in the shape of a photo', () => {
  expect(viewfinderFrame({ width: 390, height: 844 }, { top: 47, bottom: 34 })).toEqual({
    x: 0,
    y: 111,
    width: 390,
    height: 520,
  });
});

test('gets narrower on a short phone, so the controls stay below it', () => {
  const frame = viewfinderFrame({ width: 375, height: 667 }, { top: 20, bottom: 0 });
  expect(frame.width / frame.height).toBeCloseTo(3 / 4, 2);
  expect(frame.y + frame.height).toBeLessThanOrEqual(667 - 174);
  expect(frame.x).toBeGreaterThan(0);
  expect(frame.x * 2 + frame.width).toBeCloseTo(375, -1);
});
