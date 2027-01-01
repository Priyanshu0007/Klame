import type { TextLine } from 'text-reader';

export type Row = {
  page: number;
  y: number;
  height: number;
  /** From left to right. */
  cells: TextLine[];
};

/** Puts what is side by side on the paper into one row, from top to bottom. */
export function rowsOf(pages: TextLine[][]): Row[] {
  return pages.flatMap((lines, page) => {
    const rows: Row[] = [];
    for (const line of [...lines].sort((a, b) => middle(a) - middle(b))) {
      const last = rows.at(-1);
      if (last && isBeside(last, line)) {
        last.cells.push(line);
        last.cells.sort((a, b) => a.x - b.x);
      } else {
        rows.push({ page, y: line.y, height: line.height, cells: [line] });
      }
    }
    return rows;
  });
}

const middle = ({ y, height }: { y: number; height: number }) => y + height / 2;

const isBeside = (row: Row, line: TextLine) =>
  Math.abs(middle(row) - middle(line)) < Math.max(row.height, line.height) / 2;

export const textOf = (row: Row) => row.cells.map((cell) => cell.text).join(' ');

/** What is right below a cell, and not too far away to belong to it. */
export function below(rows: Row[], row: Row, cell: TextLine): TextLine[] {
  const next = rows[rows.indexOf(row) + 1];
  if (!next || next.page !== row.page || next.y - row.y > row.height * 4) return [];
  return next.cells.filter((other) => other.x < cell.x + cell.width && cell.x < other.x + other.width);
}
