import type { LineKey, PaperDetails, PaperKind } from '@/details/types';
import { doc } from '@/store/test-fixtures';

import { remindersFor } from './plan';

const at = (year: number, month: number, day: number) => new Date(year, month - 1, day, 10).getTime();
const now = new Date(2027, 0, 1, 12).getTime();

/** A paper of this kind, with these lines. */
function paperWith(kind: PaperKind, lines: Partial<Record<LineKey, string>>, id = 'phone', name = 'Scan') {
  const written = Object.entries(lines).map(([key, value]) => [key, { value, sure: true }]);
  const details: PaperDetails = { kind, lines: Object.fromEntries(written) };
  return doc(id, { name, details });
}

const purchase = (end: string, id?: string) => paperWith('purchase', { from: 'Croma', end }, id);
const timesFor = (end: string) => remindersFor([purchase(end)], now).map((reminder) => reminder.at);

test.each([
  ['30 days before the end', '2028-03-12', [at(2028, 2, 11)]],
  ['a week before, with less than 30 days left', '2027-01-20', [at(2027, 1, 13)]],
  ['not at all, with less than a week left', '2027-01-06', []],
  ['not at all, when it ended', '2026-12-01', []],
  // At 12:00, the 10:00 of the same day has passed.
  ['a week before, when the 30 days begin today', '2027-01-31', [at(2027, 1, 24)]],
  ['tomorrow, when the 30 days begin then', '2027-02-01', [at(2027, 1, 2)]],
])('reminds %s', (_, end, times) => {
  expect(timesFor(end)).toEqual(times);
});

// The phone shows one line of a title, so a long name there would cut off the day.
test('says what ends and when, and then names the shop and the paper', () => {
  const document = paperWith('purchase', { from: 'Croma', end: '2028-03-12' }, 'phone', 'Phone invoice');
  expect(remindersFor([document], now)).toEqual([
    {
      id: 'end-phone',
      documentId: 'phone',
      at: at(2028, 2, 11),
      title: 'Warranty ends 12 Mar 2028',
      body: 'Croma, Phone invoice',
    },
  ]);
});

test.each<[PaperKind, string]>([
  ['purchase', 'Warranty ends 12 Mar 2028'],
  ['service', 'Guarantee ends 12 Mar 2028'],
  ['insurance', 'Policy ends 12 Mar 2028'],
  ['government', 'Document expires 12 Mar 2028'],
])('for a %s it says "%s"', (kind, title) => {
  const [reminder] = remindersFor([paperWith(kind, { end: '2028-03-12' })], now);
  expect(reminder.title).toBe(title);
});

test('without a shop it names only the paper', () => {
  const [reminder] = remindersFor([paperWith('purchase', { from: '', end: '2028-03-12' })], now);
  expect(reminder.body).toBe('Scan');
});

test('an end that follows from the length of the warranty counts too', () => {
  const document = paperWith('purchase', { date: '2026-03-12', length: 'P2Y' });
  expect(remindersFor([document], now).map((reminder) => reminder.at)).toEqual([at(2028, 2, 11)]);
});

test('an end that was not checked says so', () => {
  const document = paperWith('purchase', { from: 'Croma', date: '2026-03-12', length: 'P2Y' });
  document.details!.lines.length!.sure = false;
  const [reminder] = remindersFor([document], now);
  expect(reminder).toMatchObject({ title: 'Warranty ends 12 Mar 2028', body: 'Check this date. Croma, Scan' });
});

test('papers without an end have none', () => {
  const bill = paperWith('bill', { due: '2028-03-12', end: '2028-03-12' }, 'bill');
  const other = paperWith('other', { date: '2028-03-12' }, 'other');
  expect(remindersFor([doc('unread'), bill, other], now)).toEqual([]);
});

test('the phone keeps few, so it gets the 50 soonest', () => {
  const ends = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10));
  const documents = ends.map((end, i) => purchase(end, `paper-${i}`)).reverse();
  const ids = remindersFor(documents, now).map((reminder) => reminder.documentId);
  expect(ids).toEqual(Array.from({ length: 50 }, (_, i) => `paper-${i}`));
});

test('a government document is called by its title', () => {
  const lines = { title: 'Trade Licence', from: 'Government of Delhi', end: '2028-03-12' };
  const [reminder] = remindersFor([paperWith('government', lines)], now);
  expect(reminder.body).toBe('Trade Licence, Government of Delhi, Scan');
});

test.each<PaperKind>(['assignment', 'book', 'newspaper', 'other'])('a paper that is one of %s has no end', (kind) => {
  expect(remindersFor([paperWith(kind, { end: '2028-03-12', due: '2028-03-12' })], now)).toEqual([]);
});
