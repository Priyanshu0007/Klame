import { countLabel, formatDate, formatMoment, formatSize } from './format';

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

test('a moment today says so, and any other has its date', () => {
  const now = new Date(2026, 11, 28, 18, 0).getTime();
  expect(formatMoment(new Date(2026, 11, 28, 9, 5).getTime(), now)).toBe('today at 09:05');
  expect(formatMoment(new Date(2026, 11, 27, 23, 59).getTime(), now)).toBe('27 Dec at 23:59');
  expect(formatMoment(new Date(2025, 11, 28, 0, 0).getTime(), now)).toBe('28 Dec 2025 at 00:00');
});
