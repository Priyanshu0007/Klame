import type { PaperDetails } from '@/details/types';
import { doc, folder } from '@/store/test-fixtures';
import type { Folder, VaultDocument } from '@/store/types';

import { mergeItems, type Incoming } from './merge';
import { timeOf, type Versions } from './versions';

const record = ({ page, openedAt, ...details }: VaultDocument, from: Folder | null = null) => ({
  ...details,
  folder: from,
});
const incomingDoc = (stamp: string, document: VaultDocument, from: Folder | null = null): Incoming => ({
  key: `document.${document.id}`,
  stamp,
  document: record(document, from),
  page: `pages/${document.id}.jpg`,
});

const vault = { folders: [folder('a')], documents: [doc('1', { openedAt: 7 })] };
const versions: Versions = { 'folder.a': { stamp: '10-a' }, 'document.1': { stamp: '10-a' } };

test('a newer version replaces the details and keeps what belongs to this phone', () => {
  const sorted = { ...vault, folders: [folder('a', { sort: 'name' })] };
  const merged = mergeItems(
    sorted,
    versions,
    [
      { key: 'folder.a', stamp: '11-b', folder: folder('a', { name: 'Car', color: 'sky' }) },
      { ...incomingDoc('11-b', doc('1', { name: 'Bill' })), page: null } as Incoming,
    ],
    100
  );
  expect(merged.folders).toEqual([folder('a', { name: 'Car', color: 'sky', sort: 'name' })]);
  expect(merged.documents).toEqual([doc('1', { name: 'Bill', openedAt: 7 })]);
  expect(merged.versions).toEqual({ 'folder.a': { stamp: '11-b' }, 'document.1': { stamp: '11-b' } });
});

describe('details', () => {
  const details: PaperDetails = { kind: 'bill', lines: { total: { value: '₹5', sure: true } } };
  const mergedWith = (theirs: PaperDetails | null | undefined) => {
    const known = { ...vault, documents: [doc('1', { details })] };
    const item = incomingDoc('11-b', doc('1', { name: 'Bill' }));
    if ('document' in item) item.document.details = theirs;
    return mergeItems(known, versions, [item], 100).documents[0];
  };

  test('newer ones replace those of this phone', () => {
    const newer: PaperDetails = { kind: 'bill', lines: {} };
    expect(mergedWith(newer)).toMatchObject({ name: 'Bill', details: newer });
  });

  test('a phone that renames a paper before it was read there takes none away', () => {
    expect(mergedWith(null)).toMatchObject({ name: 'Bill', details });
  });

  test('a phone with an older Klame, which writes none, takes none away', () => {
    expect(mergedWith(undefined)).toMatchObject({ name: 'Bill', details });
  });
});

test('an older version changes nothing, deleted or not', () => {
  const merged = mergeItems(
    vault,
    versions,
    [
      { key: 'folder.a', stamp: '9-z', deleted: true },
      incomingDoc('9-z', doc('1', { name: 'Old' })),
    ],
    100
  );
  expect(merged).toEqual({ ...vault, versions });
});

test('a new paper arrives unopened, with its first page', () => {
  const merged = mergeItems(vault, versions, [incomingDoc('5-a', doc('2'))], 100);
  expect(merged.documents[1]).toEqual(doc('2', { openedAt: null, page: 'pages/2.jpg' }));
});

test('deleting removes the item and remembers that it did', () => {
  const merged = mergeItems(vault, versions, [{ key: 'document.1', stamp: '11-b', deleted: true }], 100);
  expect(merged.documents).toEqual([]);
  expect(merged.versions['document.1']).toEqual({ stamp: '11-b', deleted: true });
});

test('a deleted folder that still holds a paper comes back, newer than its deletion', () => {
  const merged = mergeItems(vault, versions, [{ key: 'folder.a', stamp: '500-b', deleted: true }], 100);
  expect(merged.folders).toEqual(vault.folders);
  expect(merged.versions['folder.a'].deleted).toBeUndefined();
  expect(timeOf(merged.versions['folder.a'].stamp)).toBe(501);
});

test('a paper brings its folder along when this phone deleted that folder', () => {
  const car = folder('car', { name: 'Car', color: 'sky', createdAt: 4 });
  const merged = mergeItems(
    vault,
    { ...versions, 'folder.car': { stamp: '20-a', deleted: true } },
    [incomingDoc('15-a', doc('2', { folderId: 'car' }), car)],
    100
  );
  expect(merged.folders.map((f) => f.name)).toEqual(['a', 'Car']);
  expect(merged.versions['folder.car']).toEqual({ stamp: expect.stringMatching(/^100-/) });
});

test('a paper whose folder is not here yet gets one that gives way to the real one', () => {
  const merged = mergeItems(vault, versions, [incomingDoc('15-a', doc('2', { folderId: 'lost' }))], 100);
  expect(merged.folders[1]).toMatchObject({ id: 'lost', name: 'Papers' });
  expect(timeOf(merged.versions['folder.lost'].stamp)).toBe(1);
});

test('a deletion of something this phone never had is not kept', () => {
  const merged = mergeItems(vault, versions, [{ key: 'document.9', stamp: '11-b', deleted: true }], 100);
  expect(merged.versions).toEqual(versions);
});

test('folders and papers end up in the order they were made', () => {
  const merged = mergeItems(
    { folders: [folder('a', { createdAt: 5 })], documents: [doc('1', { addedAt: 5 })] },
    {},
    [
      { key: 'folder.b', stamp: '9-a', folder: folder('b', { createdAt: 2 }) },
      incomingDoc('9-a', doc('2', { addedAt: 2 })),
    ],
    100
  );
  expect(merged.folders.map((f) => f.id)).toEqual(['b', 'a']);
  expect(merged.documents.map((d) => d.id)).toEqual(['2', '1']);
});
