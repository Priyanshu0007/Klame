import type { PageCorners } from 'page-scanner';

/** A page on a 1000 point wide screen, `by` points to the right. */
export const moved = (by: number): PageCorners => ({
  topLeft: { x: 200 + by, y: 200 },
  topRight: { x: 700 + by, y: 210 },
  bottomRight: { x: 710 + by, y: 900 },
  bottomLeft: { x: 190 + by, y: 890 },
});
