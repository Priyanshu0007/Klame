import type { TextLine } from 'text-reader';

import { rowsOf, textOf } from './rows';

const line = (text: string, x: number, middle: number, height: number, width = 0.1): TextLine => ({
  text,
  x,
  y: middle - height / 2,
  width,
  height,
  confidence: 1,
});
const rows = (...lines: TextLine[]) => rowsOf([lines]).map(textOf);

// As read from a photo of a real invoice, whose paper was not flat.
test('a line that runs down a little is still one row', () => {
  expect(
    rows(
      line('1,69,998.60', 0.834, 0.6409, 0.0082),
      line('Grand Total', 0.275, 0.6364, 0.0073),
      line('2.00 NOS', 0.394, 0.6368, 0.0073)
    )
  ).toEqual(['Grand Total 2.00 NOS 1,69,998.60']);
});

test('each label gets what is closest to it, when the two halves of a page are not level', () => {
  expect(
    rows(
      line('Invoice No.', 0.035, 0.1419, 0.0116),
      line(': BT/34', 0.166, 0.1453, 0.0162),
      line('E-Way Bill No.', 0.475, 0.1504, 0.0131),
      line(': 7613', 0.606, 0.1499, 0.0144),
      line('Dated', 0.035, 0.157, 0.0116),
      line(': 05-01-2023', 0.167, 0.1595, 0.0135),
      line('Terms', 0.473, 0.1642, 0.0116),
      line(': GEM', 0.603, 0.1635, 0.0102)
    )
  ).toEqual(['Invoice No. : BT/34 E-Way Bill No. : 7613', 'Dated : 05-01-2023 Terms : GEM']);
});

test('what stands halfway between two rows belongs to neither', () => {
  expect(rows(line('One', 0.1, 0.1, 0.01), line('12', 0.5, 0.106, 0.01), line('Two', 0.1, 0.112, 0.01))).toEqual([
    'One',
    '12',
    'Two',
  ]);
});

test('lines of one column are never beside each other', () => {
  expect(rows(line('One', 0.1, 0.1, 0.02), line('Two', 0.12, 0.109, 0.02))).toEqual(['One', 'Two']);
});
