type Point = { x: number; y: number };
type Size = { width: number; height: number };
/** A page before zooming, in screen coordinates. */
export type PageFrame = Size & { centerX: number; centerY: number };
/** The part of the screen that a page can be read in, clear of the controls. */
export type Room = { left: number; right: number; top: number; bottom: number };
/** Where a moved and zoomed page is, measured from its frame. */
export type Placement = Point & { scale: number };

/** The offset that keeps the page point first touched at `from` under the fingers, now at `to`. */
export function zoomAround(
  start: Placement,
  scale: number,
  from: Point,
  to: Point,
  frame: PageFrame
): Point {
  'worklet';
  const growth = scale / start.scale;
  return {
    x: to.x - frame.centerX - (from.x - frame.centerX - start.x) * growth,
    y: to.y - frame.centerY - (from.y - frame.centerY - start.y) * growth,
  };
}

/** How far a page can move along each axis. A page smaller than the room stays in its middle. */
export function offsetRange(scale: number, frame: PageFrame, room: Room) {
  'worklet';
  const axis = (length: number, center: number, low: number, high: number): [number, number] => {
    const toMiddle = (low + high) / 2 - center;
    const hidden = Math.max(0, (length * scale - (high - low)) / 2);
    return [toMiddle - hidden, toMiddle + hidden];
  };
  return {
    x: axis(frame.width, frame.centerX, room.left, room.right),
    y: axis(frame.height, frame.centerY, room.top, room.bottom),
  };
}

/** Keeps a page from being moved past its own edges. */
export function clampOffset(offset: Point, scale: number, frame: PageFrame, room: Room): Point {
  'worklet';
  const { x, y } = offsetRange(scale, frame, room);
  return {
    x: Math.min(x[1], Math.max(x[0], offset.x)),
    y: Math.min(y[1], Math.max(y[0], offset.y)),
  };
}

/** A page as wide as the room: in its middle, or from its top when the page is taller. */
export function fitToWidth(ratio: number, room: Room): PageFrame {
  const width = room.right - room.left;
  const height = width / ratio;
  const spare = Math.max(0, room.bottom - room.top - height);
  return {
    width,
    height,
    centerX: (room.left + room.right) / 2,
    centerY: room.top + (spare + height) / 2,
  };
}

/** The placement in `to` that looks the same as `placement` does in `from`. */
export function samePlace(placement: Placement, from: PageFrame, to: PageFrame): Placement {
  'worklet';
  return {
    scale: (placement.scale * from.width) / to.width,
    x: from.centerX + placement.x - to.centerX,
    y: from.centerY + placement.y - to.centerY,
  };
}

/**
 * Where to put a page zoomed by a tap at `point`. Reading starts at the left, so the start of the
 * line is shown whenever the tapped place still fits on the screen with it.
 */
export function lineStart(point: Point, scale: number, frame: PageFrame, room: Room): Point {
  'worklet';
  const around = zoomAround({ x: 0, y: 0, scale: 1 }, scale, point, point, frame);
  const fromLeft = (point.x - (frame.centerX - frame.width / 2)) * scale;
  const fits = fromLeft < (room.right - room.left) * 0.9;
  return clampOffset({ x: fits ? Infinity : around.x, y: around.y }, scale, frame, room);
}

const steps = [1, 1.5, 2, 3, 4];
export const MAX_SCALE = steps[steps.length - 1];

/** The zoom that the plus (1) or minus (-1) button goes to. */
export function nextStep(scale: number, direction: 1 | -1) {
  // A spring can stop just short of its step, and must not be sent to the same one again.
  const near = 0.05;
  return direction === 1
    ? (steps.find((step) => step > scale + near) ?? MAX_SCALE)
    : (steps.findLast((step) => step < scale - near) ?? 1);
}
