type Point = { x: number; y: number };
type Size = { width: number; height: number };
/** A page before zooming, in screen coordinates. */
export type PageFrame = Size & { centerX: number; centerY: number };

/** The offset that keeps the page point first touched at `from` under the fingers, now at `to`. */
export function zoomAround(
  start: Point & { scale: number },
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

/** Keeps a zoomed page covering the screen, or centred where it is smaller than the screen. */
export function clampOffset(offset: Point, scale: number, frame: PageFrame, screen: Size): Point {
  'worklet';
  const clampAxis = (value: number, length: number, center: number, limit: number) => {
    const toMiddle = limit / 2 - center;
    const hidden = Math.max(0, (length * scale - limit) / 2);
    return Math.min(toMiddle + hidden, Math.max(toMiddle - hidden, value));
  };
  return {
    x: clampAxis(offset.x, frame.width, frame.centerX, screen.width),
    y: clampAxis(offset.y, frame.height, frame.centerY, screen.height),
  };
}
