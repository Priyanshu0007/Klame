import {
  areaOf,
  between,
  clockwise,
  insidePicture,
  isConvex,
  largestMove,
  moveCorner,
  moveSide,
  trimmed,
  wholePicture,
} from './corners';

const page = {
  topLeft: { x: 0.2, y: 0.1 },
  topRight: { x: 0.8, y: 0.15 },
  bottomRight: { x: 0.85, y: 0.9 },
  bottomLeft: { x: 0.15, y: 0.85 },
};

test('a corner follows the finger', () => {
  expect(moveCorner(page, 'topLeft', { x: 0.25, y: 0.12 })).toEqual({ ...page, topLeft: { x: 0.25, y: 0.12 } });
});

test('a corner dragged outside stops at the edge of the picture', () => {
  expect(moveCorner(page, 'topLeft', { x: -0.3, y: -2 }).topLeft).toEqual({ x: 0, y: 0 });
  expect(moveCorner(page, 'bottomRight', { x: 7, y: 1.2 }).bottomRight).toEqual({ x: 1, y: 1 });
});

test.each([
  ['past the opposite corner', { x: 0.95, y: 0.95 }],
  ['past the right side', { x: 0.95, y: 0.1 }],
  ['onto the line between its neighbours', { x: 0.475, y: 0.5 }],
  ['onto its neighbour', { x: 0.8, y: 0.15 }],
])('a corner dragged %s leaves the last good shape', (_, to) => {
  expect(moveCorner(page, 'topLeft', to)).toEqual(page);
});

test('a side moves both its corners along the sides next to it, and the far side stays', () => {
  const next = moveSide(wholePicture, 'left', { x: 0.2, y: 0.5 });
  expect(next.topLeft.x).toBeCloseTo(0.2);
  expect(next.topLeft.y).toBeCloseTo(0);
  expect(next.bottomLeft.x).toBeCloseTo(0.2);
  expect(next.bottomLeft.y).toBeCloseTo(1);
  expect(next.topRight).toEqual(wholePicture.topRight);
  expect(next.bottomRight).toEqual(wholePicture.bottomRight);
});

test('moving a side keeps the slant of the sides next to it', () => {
  const next = moveSide(page, 'top', { x: 0, y: 0.2 });
  const slant = (a: { x: number; y: number }, b: { x: number; y: number }) => (b.x - a.x) / (b.y - a.y);
  expect(slant(next.topLeft, next.bottomLeft)).toBeCloseTo(slant(page.topLeft, page.bottomLeft));
  expect(slant(next.topRight, next.bottomRight)).toBeCloseTo(slant(page.topRight, page.bottomRight));
});

test('a side cannot be pushed through the far side or out of the picture', () => {
  expect(moveSide(page, 'top', { x: 0, y: 0.9 })).toEqual(page);
  const out = moveSide(page, 'bottom', { x: 0, y: 3 });
  for (const corner of Object.values(out)) {
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeLessThanOrEqual(1);
  }
  expect(isConvex(out)).toBe(true);
});

test('corners are put in order, clockwise from the top left', () => {
  const { topLeft, topRight, bottomRight, bottomLeft } = page;
  expect(clockwise([bottomRight, topLeft, bottomLeft, topRight])).toEqual(page);
});

test('a page turned by about 45 degrees keeps its corners where they were', () => {
  const at = (degrees: number) =>
    [0, 90, 180, 270].map((quarter) => {
      const angle = ((degrees + quarter - 135) * Math.PI) / 180;
      return { x: 200 + 100 * Math.cos(angle), y: 300 + 100 * Math.sin(angle) };
    });
  let last = clockwise(at(0));
  for (let degrees = 5; degrees <= 90; degrees += 5) {
    const next = clockwise(at(degrees), last);
    expect(largestMove(last, next)).toBeLessThan(12);
    last = next;
  }
});

test('halfway between two shapes every corner is halfway', () => {
  expect(between(wholePicture, page, 0)).toEqual(wholePicture);
  expect(between(wholePicture, page, 1)).toEqual(page);
  expect(between(wholePicture, page, 0.5).topLeft).toEqual({ x: 0.1, y: 0.05 });
});

test('the area of a shape', () => {
  expect(areaOf(wholePicture)).toBeCloseTo(1);
  expect(areaOf(moveSide(wholePicture, 'left', { x: 0.5, y: 0 }))).toBeCloseTo(0.5);
});

test('a page found partly outside the picture is cut off at its edge', () => {
  const found = { ...page, topRight: { x: 1.16, y: -0.1 } };
  expect(insidePicture(found)).toEqual({ ...page, topRight: { x: 1, y: 0 } });
});

test('a found page that has no usable shape inside the picture is no page', () => {
  const flat = { x: 1.2, y: 0.5 };
  expect(insidePicture({ ...page, topRight: flat, bottomRight: { x: 1.4, y: 0.5 } })).toBeUndefined();
});

test('a page loses a sliver on every side, so none of the table is left', () => {
  const next = trimmed(page);
  expect(areaOf(next) / areaOf(page)).toBeCloseTo(0.985, 2);
  expect(next.topLeft.x).toBeGreaterThan(page.topLeft.x);
  expect(next.bottomRight.y).toBeLessThan(page.bottomRight.y);
  expect(largestMove(page, next)).toBeLessThan(0.006);
});

test('a side at the edge of the picture has no table next to it, and is not trimmed', () => {
  expect(trimmed(wholePicture)).toEqual(wholePicture);
  const half = moveSide(wholePicture, 'left', { x: 0.5, y: 0 });
  expect(trimmed(half)).toMatchObject({ topRight: { x: 1, y: 0 }, bottomRight: { x: 1, y: 1 } });
  expect(trimmed(half).topLeft.x).toBeGreaterThan(0.5);
  expect(trimmed(half).topLeft.y).toBe(0);
});
