import { configureStore } from '@reduxjs/toolkit';
import type { TextLine } from 'text-reader';

import { rootReducer } from '@/store/root';
import { doc, folder, stateWith } from '@/store/test-fixtures';
import type { VaultDocument } from '@/store/types';
import { cardClosed } from '@/store/reading-slice';
import { documentRemoved, kindChosen, lineEdited } from '@/store/vault-slice';

import { makeReader } from './reader';
import { paper } from './test-paper';

const invoice = (total: string) => [paper(`Tax Invoice\nInvoice No: 20931\nInvoice Date: 12/03/2026\nGrand Total: ₹${total}`)];

/** A phone with papers 1 to 5, where each is read when the test says so. */
function setUp() {
  const documents = ['1', '2', '3', '4', '5'].map((id) => doc(id));
  const store = configureStore({ reducer: rootReducer, preloadedState: stateWith([folder('a')], documents) });
  const open = new Map<string, { resolve: (pages: TextLine[][]) => void; reject: (error: Error) => void }>();
  const asked: string[] = [];
  const reader = makeReader({
    pages: ({ id }: VaultDocument) => {
      asked.push(id);
      return new Promise((resolve, reject) => open.set(id, { resolve, reject }));
    },
    store,
    now: () => new Date(2026, 11, 31).getTime(),
    region: { monthFirst: false, rupees: 'no' },
  });
  const settled = () => new Promise<void>((resolve) => setImmediate(() => resolve()));
  return {
    store,
    reader,
    asked,
    reading: () => store.getState().reading,
    details: (id: string) => store.getState().vault.documents.find((d) => d.id === id)?.details,
    async finish(id: string, pages: TextLine[][]) {
      open.get(id)!.resolve(pages);
      await settled();
    },
    async fail(id: string) {
      open.get(id)!.reject(new Error('damaged'));
      await settled();
    },
  };
}

test('papers are read one after the other, and then have details', async () => {
  const { reader, asked, reading, details, finish } = setUp();
  const done = reader.add(['1', '2'], { card: true });
  expect(reading().papers).toEqual({ 1: 'reading', 2: 'waiting' });
  expect(asked).toEqual(['1']);

  await finish('1', invoice('54,990.00'));
  expect(details('1')).toEqual({
    kind: 'purchase',
    lines: { date: { value: '2026-03-12', sure: true }, total: { value: '₹54,990.00', sure: true } },
  });
  expect(reading().papers).toEqual({ 2: 'reading' });
  await finish('2', invoice('120.00'));
  await done;
  expect(details('2')?.lines.total?.value).toBe('₹120.00');
  expect(reading()).toEqual({ papers: {}, card: { ids: ['1', '2'] } });
});

test('a damaged paper does not stop the others', async () => {
  const { reader, reading, details, finish, fail } = setUp();
  const done = reader.add(['1', '2', '3'], { card: true });
  await finish('1', invoice('1.00'));
  await fail('2');
  await finish('3', invoice('3.00'));
  await done;
  expect(reading().papers).toEqual({ 2: 'failed' });
  expect([details('1'), details('2'), details('3')].map((d) => d?.lines.total?.value)).toEqual(['₹1.00', undefined, '₹3.00']);
});

test('a paper deleted before its turn is skipped', async () => {
  const { store, reader, asked, reading, finish } = setUp();
  const done = reader.add(['1', '2', '3']);
  store.dispatch(documentRemoved('2'));
  await finish('1', invoice('1.00'));
  await finish('3', invoice('3.00'));
  await done;
  expect(asked).toEqual(['1', '3']);
  expect(reading().papers).toEqual({});
});

test.each(['finish', 'fail'] as const)('a paper deleted while it is read leaves nothing when that %ses', async (how) => {
  const phone = setUp();
  const done = phone.reader.add(['1']);
  phone.store.dispatch(documentRemoved('1'));
  await phone[how]('1', invoice('1.00'));
  await done;
  expect(phone.reading().papers).toEqual({});
  expect(phone.details('1')).toBeUndefined();
});

test('papers added during a reading are read after it', async () => {
  const { reader, reading, details, finish } = setUp();
  const done = reader.add(['1'], { card: true });
  void reader.add(['2'], { card: true });
  expect(reading().card).toEqual({ ids: ['1', '2'] });
  await finish('1', invoice('1.00'));
  await finish('2', invoice('2.00'));
  await done;
  expect(details('2')).toBeDefined();
});

test('the card goes when none of its papers say anything', async () => {
  const { reader, reading, details, finish, fail } = setUp();
  const done = reader.add(['1', '2'], { card: true });
  await finish('1', []);
  expect(reading().card).not.toBeNull();
  await fail('2');
  await done;
  expect(reading().card).toBeNull();
  expect(details('1')).toEqual({ kind: 'other', lines: {} });
});

test('a card the user closed stays closed', async () => {
  const { store, reader, reading, finish } = setUp();
  const done = reader.add(['1'], { card: true });
  store.dispatch(cardClosed());
  await finish('1', invoice('1.00'));
  await done;
  expect(reading().card).toBeNull();
});

test('a type chosen while the paper is read is the one it is read for', async () => {
  const { store, reader, asked, details, finish } = setUp();
  const done = reader.add(['1']);
  store.dispatch(kindChosen({ id: '1', kind: 'service' }));
  void reader.add(['1']);
  store.dispatch(lineEdited({ id: '1', key: 'date', value: '2026-03-13' }));
  await finish('1', invoice('1.00'));
  await done;
  expect(asked).toEqual(['1']);
  expect(details('1')).toEqual({
    kind: 'service',
    kindMine: true,
    lines: { date: { value: '2026-03-13', sure: true, mine: true }, total: { value: '₹1.00', sure: true } },
  });
});

test('adding nothing does not stop later papers from being read', async () => {
  const { reader, asked } = setUp();
  await reader.add([]);
  void reader.add(['1']);
  expect(asked).toEqual(['1']);
});

test('the last paper is not recognised twice for another type', async () => {
  const { store, reader, asked, details, finish } = setUp();
  const first = reader.add(['1']);
  await finish('1', invoice('1.00'));
  await first;
  store.dispatch(kindChosen({ id: '1', kind: 'bill' }));
  await reader.add(['1']);
  expect(asked).toEqual(['1']);
  expect(details('1')).toMatchObject({ kind: 'bill', lines: { total: { value: '₹1.00' } } });
});
