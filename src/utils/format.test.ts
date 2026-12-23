import { countLabel, formatDate, formatSize } from './format';

test.each([
  [0, '0 KB'],
  [400, '1 KB'],
  [96_000, '96 KB'],
  [999_600, '1.0 MB'],
  [1_240_000, '1.2 MB'],
  [18_400_000, '18 MB'],
  [2_500_000_000, '2.5 GB'],
])('%i bytes reads as %s', (bytes, text) => expect(formatSize(bytes)).toBe(text));

test('counts use the right plural', () => {
  expect(countLabel(0, 'file')).toBe('0 files');
  expect(countLabel(1, 'file')).toBe('1 file');
  expect(countLabel(1200, 'file')).toBe('1,200 files');
});

test('dates show the year only when it is not this year', () => {
  const now = new Date(2026, 11, 23).getTime();
  expect(formatDate(new Date(2026, 11, 3).getTime(), now)).toBe('3 Dec');
  expect(formatDate(new Date(2025, 5, 9).getTime(), now)).toBe('9 Jun 2025');
});
