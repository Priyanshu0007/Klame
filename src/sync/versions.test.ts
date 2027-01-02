import type { PaperDetails } from '@/details/types';
import { doc, folder } from '@/store/test-fixtures';

import { changedKeys, isNewer, newStamp, timeOf, versionOf } from './versions';

test('a new version is later than the one before, even when the clock is behind', () => {
  expect(timeOf(newStamp(100))).toBe(100);
  expect(timeOf(newStamp(100, '40-ab'))).toBe(100);
  expect(timeOf(newStamp(5, '9-ab'))).toBe(10);
});

test('two changes in the same millisecond still get different versions', () => {
  expect(newStamp(100)).not.toBe(newStamp(100));
});

test('the later version is newer, and equal times are settled the same way on every phone', () => {
  expect(isNewer('10-a', '9-z')).toBe(true);
  expect(isNewer('9-b', '9-a')).toBe(true);
  expect(isNewer('9-a', '9-b')).toBe(false);
  expect(isNewer('9-a', '9-a')).toBe(false);
  expect(isNewer('0-', undefined)).toBe(true);
});

test('items from before there was sync count from when they were made', () => {
  const vault = { folders: [folder('a', { createdAt: 5 })], documents: [doc('1', { addedAt: 7 })] };
  expect(versionOf(vault, {}, 'folder.a')).toEqual({ stamp: '5-' });
  expect(versionOf(vault, {}, 'document.1')).toEqual({ stamp: '7-' });
  expect(versionOf(vault, {}, 'document.2')).toBeUndefined();
  expect(versionOf(vault, { 'document.1': { stamp: '9-x' } }, 'document.1')).toEqual({ stamp: '9-x' });
});

test('what was added, edited, moved and deleted is found', () => {
  const before = {
    folders: [folder('a'), folder('b'), folder('gone')],
    documents: [doc('same'), doc('renamed'), doc('moved'), doc('deleted')],
  };
  const after = {
    folders: [folder('a'), folder('b', { color: 'sky' }), folder('new')],
    documents: [doc('same'), doc('renamed', { name: 'Bill' }), doc('moved', { folderId: 'b' }), doc('added')],
  };
  expect(changedKeys(before, after)).toEqual([
    { key: 'folder.b', deleted: false },
    { key: 'folder.new', deleted: false },
    { key: 'folder.gone', deleted: true },
    { key: 'document.renamed', deleted: false },
    { key: 'document.moved', deleted: false },
    { key: 'document.added', deleted: false },
    { key: 'document.deleted', deleted: true },
  ]);
});

test('sorting a folder, opening a paper and drawing its first page are not changes', () => {
  const before = { folders: [folder('a')], documents: [doc('1')] };
  const after = {
    folders: [folder('a', { sort: 'name' })],
    documents: [doc('1', { openedAt: 9, page: null })],
  };
  expect(changedKeys(before, after)).toEqual([]);
});

test('changed details are a change, but the same ones read again are not', () => {
  const details = (total: string): PaperDetails => ({
    kind: 'other',
    lines: { total: { value: total, sure: true } },
  });
  const vault = (read?: PaperDetails) => ({ folders: [], documents: [doc('1', { details: read })] });
  const change = [{ key: 'document.1', deleted: false }];
  expect(changedKeys(vault(), vault(details('₹5')))).toEqual(change);
  expect(changedKeys(vault(details('₹5')), vault(details('₹6')))).toEqual(change);
  expect(changedKeys(vault(details('₹5')), vault(details('₹5')))).toEqual([]);
});
