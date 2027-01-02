import { endOf, leftToCheck, rowSummaryOf, summaryOf } from './show';
import type { LineKey, PaperDetails, PaperKind } from './types';

const details = (kind: PaperKind, values: Partial<Record<LineKey, string>>, unsure: LineKey[] = []): PaperDetails => ({
  kind,
  lines: Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, { value, sure: !unsure.includes(key as LineKey) }])
  ),
});
const today = '2027-01-01';

describe('the end of the cover', () => {
  test('is worked out from the date and the warranty', () => {
    expect(endOf(details('purchase', { date: '2026-03-12', length: 'P2Y' }))).toEqual({ value: '2028-03-12', sure: true });
    expect(endOf(details('service', { date: '2026-11-02', length: 'P90D' }))?.value).toBe('2027-01-31');
  });

  test('is only as sure as both of them', () => {
    expect(endOf(details('purchase', { date: '2026-03-12', length: 'P2Y' }, ['date']))?.sure).toBe(false);
    expect(endOf(details('purchase', { date: '2026-03-12', length: 'P2Y' }, ['length']))?.sure).toBe(false);
  });

  test('is what the paper says, when it does', () => {
    const stated = details('purchase', { date: '2026-03-12', length: 'P2Y', end: '2028-03-11' });
    expect(endOf(stated)?.value).toBe('2028-03-11');
  });

  test('is unknown without both, or when the user removed it', () => {
    expect(endOf(details('purchase', { date: '2026-03-12' }))).toBeUndefined();
    expect(endOf(details('purchase', { length: 'P2Y', date: '' }))).toBeUndefined();
    const removed = details('purchase', { date: '2026-03-12', length: 'P2Y' });
    removed.lines.end = { value: '', sure: true, mine: true };
    expect(endOf(removed)).toBeUndefined();
  });

  test('is nothing a bill has', () => {
    expect(endOf(details('bill', { date: '2026-03-12', length: 'P2Y', end: '2028-03-11' }))).toBeUndefined();
  });
});

describe('the summary', () => {
  const insured = (end: string) => summaryOf(details('insurance', { end }), today);

  test('of something that is covered', () => {
    expect(insured('2027-02-01')).toBe('Covered until 1 Feb 2027');
    expect(insured('2027-01-31')).toBe('Cover ends in 30 days');
    expect(insured('2027-01-03')).toBe('Cover ends in 2 days');
    expect(insured('2027-01-02')).toBe('Cover ends tomorrow');
    expect(insured('2027-01-01')).toBe('Cover ends today');
    expect(insured('2026-12-31')).toBe('Cover ended 31 Dec 2026');
    expect(summaryOf(details('purchase', { date: '2026-03-12', length: 'P2Y' }), today)).toBe('Covered until 12 Mar 2028');
  });

  test('of a bill', () => {
    expect(summaryOf(details('bill', { total: '₹2,140', due: '2026-04-05' }), today)).toBe('₹2,140 due 5 Apr 2026');
    expect(summaryOf(details('bill', { due: '2026-04-05' }), today)).toBe('Due 5 Apr 2026');
    expect(summaryOf(details('bill', { total: '₹2,140', date: '2026-03-20' }), today)).toBe('₹2,140 on 20 Mar 2026');
  });

  test('of anything else', () => {
    expect(summaryOf(details('purchase', { total: '₹54,990', date: '2026-03-12' }), today)).toBe('₹54,990 on 12 Mar 2026');
    expect(summaryOf(details('other', { total: '₹54,990' }), today)).toBe('₹54,990');
    expect(summaryOf(details('other', { date: '2026-03-12' }), today)).toBe('12 Mar 2026');
  });

  test('of a government document says that it expires, as it covers nothing', () => {
    const valid = (end: string) => summaryOf(details('government', { end }), today);
    expect(valid('2029-04-10')).toBe('Valid until 10 Apr 2029');
    expect(valid('2027-01-31')).toBe('Expires in 30 days');
    expect(valid('2027-01-02')).toBe('Expires tomorrow');
    expect(valid('2027-01-01')).toBe('Expires today');
    expect(valid('2026-12-31')).toBe('Expired 31 Dec 2026');
    expect(summaryOf(details('government', { date: '2026-04-10', length: 'P3Y' }), today)).toBe('Valid until 10 Apr 2029');
    expect(summaryOf(details('government', { title: 'Notification', date: '2026-04-10' }), today)).toBe('Issued 10 Apr 2026');
  });

  test('of an assignment is when it is due', () => {
    expect(summaryOf(details('assignment', { title: 'Essay', due: '2027-01-20' }), today)).toBe('Due 20 Jan 2027');
    expect(summaryOf(details('assignment', { from: 'Delhi University' }), today)).toBe('Delhi University');
  });

  test('of a book is who wrote it', () => {
    expect(summaryOf(details('book', { title: 'Gitanjali', author: 'Rabindranath Tagore' }), today)).toBe('by Rabindranath Tagore');
    expect(summaryOf(details('book', { title: 'Gitanjali', from: 'Macmillan' }), today)).toBe('Macmillan');
  });

  test('of a newspaper is its day', () => {
    expect(summaryOf(details('newspaper', { from: 'Behar Herald', date: '2019-10-15' }), today)).toBe('15 Oct 2019');
  });

  test('is the title when nothing else is known', () => {
    expect(summaryOf(details('book', { title: 'Gitanjali' }), today)).toBe('Gitanjali');
    expect(summaryOf(details('newspaper', { from: 'Behar Herald' }), today)).toBe('Behar Herald');
    expect(summaryOf(details('other', { title: 'Class 10 Mathematics' }), today)).toBe('Class 10 Mathematics');
  });

  test('is nothing when there is nothing to say', () => {
    expect(summaryOf(details('other', {}), today)).toBeNull();
    expect(summaryOf(details('purchase', { from: 'Croma', total: '' }), today)).toBeNull();
  });
});

describe('the summary in a list', () => {
  const inList = (...paper: Parameters<typeof details>) => rowSummaryOf(details(...paper), today);

  test('says when one of the values in it has to be checked', () => {
    const bought = { date: '2026-03-12', length: 'P2Y' };
    expect(inList('purchase', bought, ['length'])).toBe('Covered until 12 Mar 2028, check this');
    expect(inList('insurance', { end: '2027-01-02' }, ['end'])).toBe('Cover ends tomorrow, check this');
    expect(inList('bill', { total: '₹2,140', due: '2026-04-05' }, ['total'])).toBe('₹2,140 due 5 Apr 2026, check this');
    expect(inList('bill', { total: '₹2,140', date: '2026-03-20' }, ['date'])).toBe('₹2,140 on 20 Mar 2026, check this');
    expect(inList('other', { total: '₹2,140' }, ['total'])).toBe('₹2,140, check this');
  });

  test('says nothing of what is not in it', () => {
    const bought = { from: 'Croma', date: '2026-03-12', length: 'P2Y', total: '₹5' };
    expect(inList('purchase', bought, ['from', 'total'])).toBe('Covered until 12 Mar 2028');
    expect(inList('bill', { total: '₹5', due: '2026-04-05', date: '2026-03-20' }, ['date'])).toBe('₹5 due 5 Apr 2026');
    expect(inList('purchase', { from: 'Croma' }, ['from'])).toBeNull();
  });
});

test('counts what is left to check, of the lines that show', () => {
  expect(leftToCheck(details('purchase', { from: 'Croma', date: '2026-03-12', total: '₹5' }, ['from', 'total']))).toBe(2);
  expect(leftToCheck(details('other', { from: 'Croma', date: '2026-03-12' }, ['from']))).toBe(0);
  expect(leftToCheck(details('purchase', { from: '' }, ['from']))).toBe(0);
});

describe('in a list, what has a title is named', () => {
  const row = (...of: Parameters<typeof details>) => rowSummaryOf(details(...of), today);

  test('by it, before what matters', () => {
    expect(row('book', { title: 'Gitanjali', author: 'Rabindranath Tagore' })).toBe('Gitanjali, by Rabindranath Tagore');
    expect(row('government', { title: 'Trade Licence', end: '2029-04-10' })).toBe('Trade Licence, valid until 10 Apr 2029');
    expect(row('assignment', { title: 'Essay', due: '2027-01-20' })).toBe('Essay, due 20 Jan 2027');
    expect(row('newspaper', { from: 'Behar Herald', date: '2019-10-15' })).toBe('Behar Herald, 15 Oct 2019');
  });

  test('once, when nothing else is known', () => {
    expect(row('book', { title: 'Gitanjali' })).toBe('Gitanjali');
  });

  test('and has to be checked when either of them does', () => {
    expect(row('book', { title: 'Gitanjali', author: 'Tagore' }, ['title'])).toBe('Gitanjali, by Tagore, check this');
    expect(row('book', { title: 'Gitanjali', author: 'Tagore' }, ['author'])).toBe('Gitanjali, by Tagore, check this');
  });

  test('without one, only what matters is said', () => {
    expect(row('government', { end: '2029-04-10' })).toBe('Valid until 10 Apr 2029');
    expect(row('purchase', { from: 'Croma', date: '2026-03-12' })).toBe('12 Mar 2026');
  });
});
