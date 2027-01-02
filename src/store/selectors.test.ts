import type { PaperDetails } from '@/details/types';

import {
  selectFolderSummaries,
  selectMonthGroups,
  selectRecentGroups,
  selectSearch,
  selectSortedDocuments,
  selectStorageUsed,
} from './selectors';
import { doc, folder, stateWith } from './test-fixtures';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const ids = (docs: { id: string }[]) => docs.map((d) => d.id);

describe('sorting', () => {
  const docs = [
    doc('x', { name: 'Bill 10', addedAt: 2, size: 5 }),
    doc('y', { name: 'bill 2', addedAt: 3, size: 1 }),
    doc('z', { name: 'Alpha', addedAt: 1, size: 9 }),
  ];
  const sorted = (sort: 'newest' | 'oldest' | 'name' | 'largest') =>
    ids(selectSortedDocuments(stateWith([folder('a')], docs, { defaultSort: sort }), 'a'));

  test('newest first', () => expect(sorted('newest')).toEqual(['y', 'x', 'z']));
  test('oldest first', () => expect(sorted('oldest')).toEqual(['z', 'x', 'y']));
  test('name ignores case and orders numbers by value', () =>
    expect(sorted('name')).toEqual(['z', 'y', 'x']));
  test('largest first', () => expect(sorted('largest')).toEqual(['z', 'x', 'y']));

  test("a folder's own sort wins over the default", () => {
    const state = stateWith([folder('a', { sort: 'oldest' })], docs, { defaultSort: 'newest' });
    expect(ids(selectSortedDocuments(state, 'a'))).toEqual(['z', 'x', 'y']);
  });

  test('leaves out documents from other folders', () => {
    const state = stateWith([folder('a')], [...docs, doc('other', { folderId: 'b' })]);
    expect(ids(selectSortedDocuments(state, 'a'))).not.toContain('other');
  });
});

describe('month groups', () => {
  const docs = [
    doc('dec', { addedAt: at(2026, 12, 1, 0) }),
    doc('nov', { addedAt: at(2026, 11, 30, 23) }),
    doc('nov2', { addedAt: at(2026, 11, 2) }),
  ];

  test('date sorts group by local month', () => {
    const groups = selectMonthGroups(stateWith([folder('a')], docs), 'a');
    expect(groups.map((g) => [g.title, ids(g.data)])).toEqual([
      ['December 2026', ['dec']],
      ['November 2026', ['nov', 'nov2']],
    ]);
  });

  test('other sorts return one untitled group', () => {
    const groups = selectMonthGroups(stateWith([folder('a', { sort: 'name' })], docs), 'a');
    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBeNull();
  });

  test('an empty folder has no groups', () => {
    expect(selectMonthGroups(stateWith([folder('a')], []), 'a')).toEqual([]);
  });
});

describe('recent groups', () => {
  // Wednesday 23 December 2026, 09:00
  const now = at(2026, 12, 23, 9);

  test('splits on local midnight and uses the later of opened and added', () => {
    const state = stateWith(
      [folder('a')],
      [
        doc('early-today', { addedAt: at(2026, 12, 23, 0) }),
        doc('late-yesterday', { addedAt: at(2026, 12, 22, 23) }),
        doc('monday', { addedAt: at(2026, 12, 21) }),
        doc('last-week', { addedAt: at(2026, 12, 20) }),
        doc('old-but-opened', { addedAt: at(2025, 1, 1), openedAt: at(2026, 12, 23, 8) }),
      ]
    );
    expect(selectRecentGroups(state, now).map((g) => [g.title, ids(g.data)])).toEqual([
      ['Today', ['old-but-opened', 'early-today']],
      ['Yesterday', ['late-yesterday']],
      ['This week', ['monday']],
      ['Earlier', ['last-week']],
    ]);
  });

  test('stops at 50 files', () => {
    const many = Array.from({ length: 60 }, (_, i) => doc(String(i), { addedAt: i }));
    const groups = selectRecentGroups(stateWith([folder('a')], many), now);
    expect(groups.flatMap((g) => g.data)).toHaveLength(50);
  });
});

describe('search', () => {
  const state = stateWith(
    [folder('a', { name: 'Work' }), folder('b', { name: 'Car' })],
    [doc('1', { name: 'Résumé' }), doc('2', { name: 'Service', folderId: 'b' })]
  );

  test('ignores accents and case', () =>
    expect(ids(selectSearch(state, 'RESUME'))).toEqual(['1']));
  test('matches folder names', () => expect(ids(selectSearch(state, 'car'))).toEqual(['2']));
  test('every word must match somewhere', () => {
    expect(ids(selectSearch(state, 'car serv'))).toEqual(['2']);
    expect(selectSearch(state, 'car resume')).toEqual([]);
  });
  test('finds a paper by its shop or its policy number', () => {
    const details = (key: 'from' | 'number', value: string): PaperDetails => ({
      kind: 'insurance',
      lines: { [key]: { value, sure: false } },
    });
    const read = stateWith(
      [folder('a', { name: 'Invoices' })],
      [
        doc('1', { name: 'Scan 24 Dec 2026', details: details('from', 'Croma') }),
        doc('2', { name: 'Scan 25 Dec 2026', details: details('number', 'AC/2026/0098812') }),
      ]
    );
    expect(ids(selectSearch(read, 'croma'))).toEqual(['1']);
    expect(ids(selectSearch(read, 'croma invoices'))).toEqual(['1']);
    expect(ids(selectSearch(read, '0098812'))).toEqual(['2']);
  });
  test('finds a book by its title or its author', () => {
    const lines = {
      title: { value: 'Gitanjali', sure: true },
      author: { value: 'Rabindranath Tagore', sure: true },
    };
    const read = stateWith([folder('a')], [doc('1', { details: { kind: 'book', lines } }), doc('2')]);
    expect(ids(selectSearch(read, 'gitanjali'))).toEqual(['1']);
    expect(ids(selectSearch(read, 'tagore'))).toEqual(['1']);
  });
  test('an empty query returns nothing', () => expect(selectSearch(state, '  ')).toEqual([]));
});

test('folder summaries count files and name the newest', () => {
  const state = stateWith(
    [folder('a'), folder('b')],
    [doc('1', { addedAt: 1 }), doc('2', { addedAt: 9 }), doc('3', { addedAt: 5 })]
  );
  const [a, b] = selectFolderSummaries(state);
  expect(a.count).toBe(3);
  expect(ids(a.latest)).toEqual(['2', '3']);
  expect(b).toMatchObject({ count: 0, latest: [] });
});

test('storage is totalled and split by folder, largest first', () => {
  const state = stateWith(
    [folder('a'), folder('b'), folder('empty')],
    [doc('1', { size: 10 }), doc('2', { size: 5 }), doc('3', { size: 30, folderId: 'b' })]
  );
  const used = selectStorageUsed(state);
  expect(used.total).toBe(45);
  expect(used.folders.map((f) => [f.folder.id, f.size])).toEqual([
    ['b', 30],
    ['a', 15],
  ]);
});
