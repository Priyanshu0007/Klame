import type { TextLine } from 'text-reader';

const COLUMNS = 80;
const ROW = 0.03;

/**
 * A made-up paper, as a reader sees it. Each line is a row, two or more spaces begin the next column,
 * and `# ` makes a row large.
 */
export function paper(text: string): TextLine[] {
  return text
    .replace(/^\n/, '')
    .split('\n')
    .flatMap((row, index) => {
      const isLarge = row.startsWith('# ');
      const height = isLarge ? 0.026 : 0.013;
      return [...row.replace(/^# /, '').matchAll(/\S+(?: \S+)*/g)].map((cell) => ({
        text: cell[0],
        x: cell.index / COLUMNS,
        y: 0.05 + index * ROW,
        width: cell[0].length / COLUMNS,
        height,
        confidence: 1,
      }));
    });
}
