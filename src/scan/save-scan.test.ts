import { scanPage } from '@/store/test-fixtures';

import { defaultScanName, saveScan, type SaveDeps } from './save-scan';

const deps = (over: Partial<SaveDeps> = {}) => {
  let next = 0;
  const stored: [string, string][] = [];
  const made: SaveDeps = {
    createId: () => `id${++next}`,
    now: () => 1000,
    store: async (uri, file) => {
      stored.push([uri, file]);
      return 10;
    },
    discard: () => {},
    readFirstPage: async (file, id) => ({ page: `pages/${id}.jpg`, pageCount: 3, pageRatio: 0.7 }),
    makePdf: async (files) => `pdf(${files.join(',')})`,
    copy: async (file) => `copy(${file})`,
    ...over,
  };
  return { made, stored };
};

const pages = [
  scanPage('1'),
  scanPage('2'),
  scanPage('p', { kind: 'photo' }),
  scanPage('3'),
];

test('pages become one PDF in their order, and each photo its own file', async () => {
  const { made, stored } = deps();
  const { added, unsaved } = await saveScan(pages, 'Boiler', 'a', [], made);
  expect(unsaved).toEqual([]);
  expect(stored).toEqual([
    ['pdf(1-flat.jpg,2-flat.jpg,3-flat.jpg)', 'files/id1.pdf'],
    ['copy(p-flat.jpg)', 'files/id2.jpg'],
  ]);
  expect(added.map((d) => [d.name, d.mimeType, d.folderId])).toEqual([
    ['Boiler', 'application/pdf', 'a'],
    ['Boiler 2', 'image/jpeg', 'a'],
  ]);
});

test('names already in the folder get a number', async () => {
  const { added } = await saveScan([scanPage('1')], 'Boiler', 'a', ['boiler'], deps().made);
  expect(added[0].name).toBe('Boiler 2');
});

test('a name with a dot in it is kept whole', async () => {
  const { added } = await saveScan([scanPage('1')], 'Receipt 4.50', 'a', [], deps().made);
  expect(added[0]).toMatchObject({ name: 'Receipt 4.50', file: 'files/id1.pdf' });
});

test('when the PDF cannot be made, its pages are still unsaved and the photo is added', async () => {
  const { made } = deps({
    makePdf: async () => {
      throw new Error('No space left');
    },
  });
  const { added, unsaved } = await saveScan(pages, 'Boiler', 'a', [], made);
  expect(unsaved).toEqual(['1', '2', '3']);
  expect(added.map((d) => d.mimeType)).toEqual(['image/jpeg']);
});

test('when the vault has no room, everything that did not fit is still unsaved', async () => {
  const { made } = deps({
    store: async () => {
      throw new Error('No space left');
    },
  });
  const { added, unsaved } = await saveScan(pages, 'Boiler', 'a', [], made);
  expect(added).toEqual([]);
  expect(unsaved).toEqual(['1', '2', '3', 'p']);
});

test('the name says what it is and when it was scanned', () => {
  const now = new Date(2026, 11, 24, 15).getTime();
  expect(defaultScanName(pages, now)).toBe('Scan 24 Dec 2026');
  expect(defaultScanName([scanPage('p', { kind: 'photo' })], now)).toBe('Photo 24 Dec 2026');
  expect(defaultScanName(pages, new Date(2026, 8, 3).getTime())).toBe('Scan 3 Sep 2026');
});
