import { wholePicture } from '@/scan/corners';

import {
  scanCleared,
  scanNamed,
  scanPageAdded,
  scanPageChanged,
  scanPageRemoved,
  scanPagesOrdered,
  scanReducer,
  type ScanState,
} from './scan-slice';
import { scanPage } from './test-fixtures';

const start = scanReducer(undefined, { type: 'init' });
const withPages = (...ids: string[]) =>
  ids.reduce<ScanState>((state, id) => scanReducer(state, scanPageAdded(scanPage(id))), start);
const ids = (state: ScanState) => state.pages.map((page) => page.id);

test('pages are kept in the order they were scanned', () => {
  expect(ids(withPages('1', '2', '3'))).toEqual(['1', '2', '3']);
});

test('changing a page leaves the others alone', () => {
  const next = scanReducer(withPages('1', '2'), scanPageChanged({ id: '2', changes: { turns: 1, flat: 'new.jpg' } }));
  expect(next.pages[0]).toEqual(scanPage('1'));
  expect(next.pages[1]).toEqual(scanPage('2', { turns: 1, flat: 'new.jpg' }));
});

test('a change that arrives after its page was deleted does nothing', () => {
  const state = scanReducer(withPages('1', '2'), scanPageRemoved('2'));
  expect(scanReducer(state, scanPageChanged({ id: '2', changes: { flat: 'late.jpg' } }))).toEqual(withPages('1'));
});

test('reordering keeps a page that was added meanwhile', () => {
  expect(ids(scanReducer(withPages('1', '2', '3'), scanPagesOrdered(['2', '1'])))).toEqual(['2', '1', '3']);
  expect(ids(scanReducer(withPages('1', '2'), scanPagesOrdered(['2', 'gone', '1'])))).toEqual(['2', '1']);
});

test('the look chosen last is used for the next page', () => {
  const next = scanReducer(withPages('1'), scanPageChanged({ id: '1', changes: { look: 'mono' } }));
  expect(next.look).toBe('mono');
  // Going back to the whole picture says nothing about how the next page should look.
  expect(scanReducer(next, scanPageChanged({ id: '1', changes: { corners: wholePicture } })).look).toBe('mono');
});

test('clearing forgets the pages and the name, but not the look', () => {
  let state = scanReducer(withPages('1'), scanNamed('Boiler'));
  state = scanReducer(state, scanPageChanged({ id: '1', changes: { look: 'mono' } }));
  expect(scanReducer(state, scanCleared())).toEqual({ pages: [], name: null, look: 'mono' });
});
