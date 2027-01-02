import { addLength, dayOf, daysBetween, formatDay, formatLength, toDay } from './days';

test.each([
  ['2026-03-12', 'P2Y', '2028-03-12'],
  ['2026-01-31', 'P1M', '2026-02-28'],
  ['2028-02-29', 'P1Y', '2029-02-28'],
  ['2026-12-15', 'P90D', '2027-03-15'],
  ['2026-11-30', 'P18M', '2028-05-30'],
])('%s and %s is %s', (day, length, end) => expect(addLength(day, length)).toBe(end));

test('a day exists or it does not', () => {
  expect(toDay(2026, 3, 12)).toBe('2026-03-12');
  expect(toDay(2028, 2, 29)).toBe('2028-02-29');
  expect(toDay(2026, 2, 29)).toBeNull();
  expect(toDay(2026, 13, 1)).toBeNull();
  expect(toDay(2026, 4, 0)).toBeNull();
  expect(toDay(1989, 4, 1)).toBeNull();
  expect(toDay(2100, 4, 1)).toBeNull();
});

test('a moment belongs to the day it is on this phone', () => {
  expect(dayOf(new Date(2026, 2, 12, 0, 1).getTime())).toBe('2026-03-12');
  expect(dayOf(new Date(2026, 2, 12, 23, 59).getTime())).toBe('2026-03-12');
});

test('counts days, also where the clocks change', () => {
  expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
  expect(daysBetween('2026-10-01', '2026-11-01')).toBe(31);
  expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
});

test('says days and lengths in words', () => {
  expect(formatDay('2026-03-02')).toBe('2 Mar 2026');
  expect(formatDay('2026-09-12')).toBe('12 Sep 2026');
  expect(['P2Y', 'P1Y', 'P18M', 'P1M', 'P90D', 'P1D'].map(formatLength)).toEqual([
    '2 years',
    '1 year',
    '18 months',
    '1 month',
    '90 days',
    '1 day',
  ]);
});
