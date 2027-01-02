import type { ReadingState } from '@/store/reading-slice';
import { doc } from '@/store/test-fixtures';

import { cardOf } from './card';
import type { PaperDetails } from './types';

const today = '2026-12-31';
const purchase = (sure: boolean): PaperDetails => ({
  kind: 'purchase',
  lines: {
    from: { value: 'Croma', sure },
    date: { value: '2026-03-12', sure: true },
    length: { value: 'P2Y', sure: true },
  },
});
const scan = (id: string, details?: PaperDetails) => doc(id, { name: `Scan ${id}`, details });
const card = (ids: string[], papers: ReadingState['papers'] = {}) => ({ card: { ids }, papers });

test('there is none without papers that were just added', () => {
  expect(cardOf({ card: null, papers: { 1: 'reading' } }, [scan('1')], today)).toBeNull();
});

test('one paper that is being read', () => {
  expect(cardOf(card(['1'], { 1: 'reading' }), [scan('1')], today)).toEqual({
    isReading: true,
    title: 'Reading Scan 1',
    note: null,
    paper: '1',
  });
});

test('several papers say how far it is', () => {
  const all = [scan('1', purchase(true)), scan('2'), scan('3')];
  const reading = card(['1', '2', '3'], { 2: 'reading', 3: 'waiting' });
  expect(cardOf(reading, all, today)).toMatchObject({ isReading: true, title: 'Reading 2 of 3 papers' });
});

test('one paper that was read says where it is from and what matters', () => {
  expect(cardOf(card(['1']), [scan('1', purchase(false))], today)).toEqual({
    isReading: false,
    title: 'Croma',
    note: 'Covered until 12 Mar 2028, 1 to check',
    paper: '1',
  });
  expect(cardOf(card(['1']), [scan('1', purchase(true))], today)?.note).toBe('Covered until 12 Mar 2028');
});

test('without a shop the paper itself is named', () => {
  const details: PaperDetails = { kind: 'other', lines: { total: { value: '₹500', sure: true } } };
  expect(cardOf(card(['1']), [scan('1', details)], today)).toMatchObject({ title: 'Scan 1', note: '₹500' });
});

test('several papers that were read are counted, without those that failed or say nothing', () => {
  const all = [
    scan('1', purchase(true)),
    scan('2', purchase(false)),
    scan('3'),
    scan('4', { kind: 'other', lines: {} }),
  ];
  expect(cardOf(card(['1', '2', '3', '4'], { 3: 'failed' }), all, today)).toEqual({
    isReading: false,
    title: '2 papers read',
    note: '1 to check',
    paper: null,
  });
});

test('papers that were deleted are not counted, and the last one takes the card with it', () => {
  expect(cardOf(card(['1', '2']), [scan('2', purchase(true))], today)).toMatchObject({ title: 'Croma', paper: '2' });
  expect(cardOf(card(['1']), [], today)).toBeNull();
});

test('papers that say nothing have no card', () => {
  expect(cardOf(card(['1']), [scan('1', { kind: 'other', lines: {} })], today)).toBeNull();
});

test('a paper with a title is called by it, and not by who made it', () => {
  const details: PaperDetails = {
    kind: 'book',
    lines: {
      title: { value: 'Gitanjali', sure: true },
      author: { value: 'Rabindranath Tagore', sure: true },
      from: { value: 'Macmillan', sure: true },
    },
  };
  expect(cardOf(card(['1']), [scan('1', details)], today)).toMatchObject({
    title: 'Gitanjali',
    note: 'by Rabindranath Tagore',
  });
});

test('what the card is called is not said twice', () => {
  const details: PaperDetails = { kind: 'book', lines: { title: { value: 'Gitanjali', sure: false } } };
  expect(cardOf(card(['1']), [scan('1', details)], today)).toMatchObject({ title: 'Gitanjali', note: '1 to check' });
});
