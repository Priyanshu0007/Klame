import type { TextLine } from 'text-reader';

export type Row = {
  page: number;
  y: number;
  height: number;
  /** From left to right. */
  cells: TextLine[];
};

/** How far apart two lines of one row can be, in heights. Up to twice as far, if it is clear which row it is. */
const LEVEL = 0.5;
const NEARLY_LEVEL = 0.75;

/** Puts what is side by side on the paper into one row, from top to bottom. */
export const rowsOf = (pages: TextLine[][]): Row[] => pages.flatMap(rowsOfPage);

/** Starts with what is most level, as paper in a photo is seldom flat, and its two halves seldom agree. */
function rowsOfPage(lines: TextLine[], page: number): Row[] {
  const sorted = [...lines].sort((a, b) => middle(a) - middle(b));
  const rowOf = new Map(sorted.map((line) => [line, [line]]));

  const pairs = pairsIn(sorted);
  for (const { a, b, apart } of pairs) {
    const [one, other] = [rowOf.get(a)!, rowOf.get(b)!];
    if (one === other || one.some((cell) => other.some((next) => overlap(cell, next)))) continue;
    if (apart >= LEVEL && !isClosest(pairs, one, other, apart)) continue;
    one.push(...other);
    for (const cell of other) rowOf.set(cell, one);
  }

  return [...new Set(rowOf.values())]
    .map((cells) => {
      cells.sort((a, b) => a.x - b.x);
      const [{ height }] = cells;
      return { page, y: Math.min(...cells.map(({ y }) => y)), height, cells };
    })
    .sort((a, b) => middleOf(a) - middleOf(b));
}

type Pair = { a: TextLine; b: TextLine; apart: number };

/** All that could be in one row, the most level first. */
function pairsIn(sorted: TextLine[]): Pair[] {
  const tallest = Math.max(...sorted.map(({ height }) => height));
  return sorted
    .flatMap((a, index) => {
      const pairs: Pair[] = [];
      for (const b of sorted.slice(index + 1)) {
        const distance = middle(b) - middle(a);
        if (distance > tallest) break;
        const apart = distance / Math.max(a.height, b.height);
        if (apart < NEARLY_LEVEL * 2 && !overlap(a, b)) pairs.push({ a, b, apart });
      }
      return pairs;
    })
    .sort((one, other) => one.apart - other.apart);
}

/** Whether neither of two parts of a row could as well belong to another row. */
const isClosest = (pairs: Pair[], one: TextLine[], other: TextLine[], apart: number) =>
  apart < NEARLY_LEVEL &&
  pairs.every(({ a, b, apart: elsewhere }) => {
    const inside = [a, b].filter((line) => one.includes(line) || other.includes(line)).length;
    return inside !== 1 || elsewhere > apart * 1.5;
  });

const middle = ({ y, height }: { y: number; height: number }) => y + height / 2;
const middleOf = ({ cells }: Row) => cells.reduce((sum, cell) => sum + middle(cell), 0) / cells.length;
const overlap = (a: TextLine, b: TextLine) => a.x < b.x + b.width && b.x < a.x + a.width;

export const textOf = (row: Row) => row.cells.map((cell) => cell.text).join(' ');

/** What is right below a cell, and not too far away to belong to it. */
export function below(rows: Row[], row: Row, cell: TextLine): TextLine[] {
  const next = rows[rows.indexOf(row) + 1];
  if (!next || next.page !== row.page || next.y - row.y > row.height * 4) return [];
  return next.cells.filter((other) => overlap(other, cell));
}
