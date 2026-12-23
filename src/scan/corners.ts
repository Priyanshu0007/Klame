import type { PageCorners, PagePoint } from 'page-scanner';

export type CornerName = keyof PageCorners;
export type SideName = 'top' | 'right' | 'bottom' | 'left';

/** Clockwise from the top left. */
export const cornerNames = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;

/** Each side's two corners, clockwise. */
export const sideCorners = {
  top: ['topLeft', 'topRight'],
  right: ['topRight', 'bottomRight'],
  bottom: ['bottomRight', 'bottomLeft'],
  left: ['bottomLeft', 'topLeft'],
} as const satisfies Record<SideName, readonly [CornerName, CornerName]>;

export const sideNames = Object.keys(sideCorners) as SideName[];

export const wholePicture: PageCorners = {
  topLeft: { x: 0, y: 0 },
  topRight: { x: 1, y: 0 },
  bottomRight: { x: 1, y: 1 },
  bottomLeft: { x: 0, y: 1 },
};

/** Twice the smallest triangle that three neighbouring corners can make, so none can be flat. */
const FLATTEST = 0.004;

const minus = (a: PagePoint, b: PagePoint): PagePoint => {
  'worklet';
  return { x: a.x - b.x, y: a.y - b.y };
};

const cross = (a: PagePoint, b: PagePoint) => {
  'worklet';
  return a.x * b.y - a.y * b.x;
};

const inside = (point: PagePoint): PagePoint => {
  'worklet';
  return { x: Math.min(1, Math.max(0, point.x)), y: Math.min(1, Math.max(0, point.y)) };
};

/** True for a shape a page can have: four corners in order, none of them flat or folded in. */
export function isConvex(corners: PageCorners) {
  'worklet';
  const ring = [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft];
  return ring.every((corner, index) => {
    const next = ring[(index + 1) % 4];
    const afterNext = ring[(index + 2) % 4];
    return cross(minus(next, corner), minus(afterNext, next)) > FLATTEST;
  });
}

/** The shape without what is outside the picture, or nothing when that leaves no page. */
export function insidePicture(corners: PageCorners): PageCorners | undefined {
  const cut = {
    topLeft: inside(corners.topLeft),
    topRight: inside(corners.topRight),
    bottomRight: inside(corners.bottomRight),
    bottomLeft: inside(corners.bottomLeft),
  };
  return isConvex(cut) ? cut : undefined;
}

export function areaOf(corners: PageCorners) {
  'worklet';
  const { topLeft, topRight, bottomRight, bottomLeft } = corners;
  return Math.abs(cross(minus(bottomRight, topLeft), minus(bottomLeft, topRight))) / 2;
}

/** Corners are from 0 to 1 across the picture. A move that would fold the page changes nothing. */
export function moveCorner(corners: PageCorners, name: CornerName, to: PagePoint): PageCorners {
  'worklet';
  const next = { ...corners, [name]: inside(to) };
  return isConvex(next) ? next : corners;
}

/** Slides a side along the two sides next to it, so that they keep their slant. */
export function moveSide(corners: PageCorners, name: SideName, by: PagePoint): PageCorners {
  'worklet';
  const [first, second] = sideCorners[name];
  // Clockwise, so the corner before `first` and the one after `second` are the far side.
  const afterSecond = name === 'top' ? 'bottomRight' : name === 'right' ? 'bottomLeft' : name === 'bottom' ? 'topLeft' : 'topRight';
  const beforeFirst = name === 'top' ? 'bottomLeft' : name === 'right' ? 'topLeft' : name === 'bottom' ? 'topRight' : 'bottomRight';
  const side = minus(corners[second], corners[first]);
  const distance = cross(side, by);
  const slide = (corner: PagePoint, along: PagePoint) => {
    const share = distance / cross(side, along);
    return inside({ x: corner.x + along.x * share, y: corner.y + along.y * share });
  };
  const next = {
    ...corners,
    [first]: slide(corners[first], minus(corners[beforeFirst], corners[first])),
    [second]: slide(corners[second], minus(corners[afterSecond], corners[second])),
  };
  return isConvex(next) ? next : corners;
}

/** How far the corner that moved the most has moved. */
export function largestMove(a: PageCorners, b: PageCorners) {
  'worklet';
  return Math.max(...cornerNames.map((name) => Math.hypot(a[name].x - b[name].x, a[name].y - b[name].y)));
}

/**
 * Puts four corners in order, clockwise from the top left. With `last`, a page keeps its corners
 * where they were, so that turning it does not make the outline spin round.
 */
export function clockwise(points: PagePoint[], last?: PageCorners): PageCorners {
  'worklet';
  const centerX = points.reduce((sum, point) => sum + point.x, 0) / 4;
  const centerY = points.reduce((sum, point) => sum + point.y, 0) / 4;
  const ring = [...points].sort(
    (a, b) => Math.atan2(a.y - centerY, a.x - centerX) - Math.atan2(b.y - centerY, b.x - centerX)
  );
  const startingAt = (first: number): PageCorners => ({
    topLeft: ring[first],
    topRight: ring[(first + 1) % 4],
    bottomRight: ring[(first + 2) % 4],
    bottomLeft: ring[(first + 3) % 4],
  });
  let best = startingAt(0);
  let least = Infinity;
  for (let first = 0; first < 4; first += 1) {
    const order = startingAt(first);
    const cost = last ? largestMove(last, order) : order.topLeft.x + order.topLeft.y;
    if (cost < least) {
      least = cost;
      best = order;
    }
  }
  return best;
}

/** The shape on the way from one to another, where `along` goes from 0 to 1. */
export function between(from: PageCorners, to: PageCorners, along: number): PageCorners {
  'worklet';
  const point = (a: PagePoint, b: PagePoint) => ({ x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along });
  return {
    topLeft: point(from.topLeft, to.topLeft),
    topRight: point(from.topRight, to.topRight),
    bottomRight: point(from.bottomRight, to.bottomRight),
    bottomLeft: point(from.bottomLeft, to.bottomLeft),
  };
}

/** Half of what a page loses of its width and height. */
const TRIM = 0.0075;

/** A little smaller, so that no line of the table is left along the edges of the page. */
export function trimmed(corners: PageCorners): PageCorners {
  const middle = {
    x: cornerNames.reduce((sum, name) => sum + corners[name].x, 0) / 4,
    y: cornerNames.reduce((sum, name) => sum + corners[name].y, 0) / 4,
  };
  // The edge of the picture is not the edge of a table.
  const inwards = (at: number, to: number) => (at <= 0.001 || at >= 0.999 ? at : at + (to - at) * TRIM);
  const corner = ({ x, y }: PagePoint) => ({ x: inwards(x, middle.x), y: inwards(y, middle.y) });
  return {
    topLeft: corner(corners.topLeft),
    topRight: corner(corners.topRight),
    bottomRight: corner(corners.bottomRight),
    bottomLeft: corner(corners.bottomLeft),
  };
}
