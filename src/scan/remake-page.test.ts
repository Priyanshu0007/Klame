import { configureStore } from '@reduxjs/toolkit';

import { rootReducer } from '@/store/root';
import { scanPageAdded, scanPageRemoved, type ScanPage } from '@/store/scan-slice';
import { scanPage } from '@/store/test-fixtures';

import { remakePage, turnPage } from './remake-page';

/** A flattener whose results arrive when the test says so. */
function slowFlatten() {
  const waiting: { page: ScanPage; done: (flat: string) => void; fail: () => void }[] = [];
  const flatten = (page: ScanPage) =>
    new Promise<{ flat: string; ratio: number }>((resolve, reject) => {
      waiting.push({ page, done: (flat) => resolve({ flat, ratio: 0.5 }), fail: () => reject(new Error('No space')) });
    });
  return { flatten, waiting };
}

const setUp = () => {
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(scanPageAdded(scanPage('1')));
  return { store, page: () => store.getState().scan.pages[0], ...slowFlatten() };
};

test('the old picture stays until the new one is ready', async () => {
  const { store, page, flatten, waiting } = setUp();
  const work = store.dispatch(remakePage('1', { turns: 1 }, flatten));
  expect(page()).toEqual(scanPage('1', { turns: 1 }));
  waiting[0].done('turned.jpg');
  await work;
  expect(page()).toEqual(scanPage('1', { turns: 1, flat: 'turned.jpg', ratio: 0.5 }));
});

test('two quick turns are both made, and a late first result is ignored', async () => {
  const { store, page, flatten, waiting } = setUp();
  const turn = () => store.dispatch(turnPage('1', flatten));
  const work = [turn(), turn()];
  expect(waiting.map((job) => job.page.turns)).toEqual([1, 2]);
  waiting[1].done('second.jpg');
  waiting[0].done('first.jpg');
  await Promise.all(work);
  expect(page()).toMatchObject({ turns: 2, flat: 'second.jpg' });
});

test('when it cannot be made, the page goes back to how it was', async () => {
  const { store, page, flatten, waiting } = setUp();
  const work = store.dispatch(remakePage('1', { look: 'mono' }, flatten));
  waiting[0].fail();
  await expect(work).rejects.toThrow('No space');
  expect(page()).toEqual(scanPage('1'));
});

test('a page deleted while it is being made stays deleted', async () => {
  const { store, flatten, waiting } = setUp();
  const work = store.dispatch(remakePage('1', { turns: 1 }, flatten));
  store.dispatch(scanPageRemoved('1'));
  waiting[0].done('late.jpg');
  await work;
  expect(store.getState().scan.pages).toEqual([]);
});

test('after four turns a page is upright again', async () => {
  const { store, page, flatten, waiting } = setUp();
  const work = [1, 2, 3, 4].map(() => store.dispatch(turnPage('1', flatten)));
  waiting.forEach((job, index) => job.done(`${index}.jpg`));
  await Promise.all(work);
  expect(page()).toMatchObject({ turns: 0, flat: '3.jpg' });
});
