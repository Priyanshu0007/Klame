import type { PaperDetails } from '@/details/types';
import { doc, folder } from '@/store/test-fixtures';

import { readDocument, readFolder, writeRecord } from './records';

const vault = {
  folders: [folder('a', { name: 'Car', color: 'sky', createdAt: 3, sort: 'name' })],
  documents: [doc('1', { name: 'Bill', openedAt: 8 })],
};

test('a folder is written without how this phone sorts it', () => {
  const text = writeRecord(vault, 'folder.a');
  expect(readFolder(text, 'a')).toEqual({ id: 'a', name: 'Car', color: 'sky', createdAt: 3 });
  expect(text).not.toContain('sort');
});

test('a paper is written with its folder, and without what only this phone knows', () => {
  const { page, openedAt, ...details } = vault.documents[0];
  expect(readDocument(writeRecord(vault, 'document.1'), '1')).toEqual({
    ...details,
    details: null,
    folder: { id: 'a', name: 'Car', color: 'sky', createdAt: 3 },
  });
});

const read: PaperDetails = {
  kind: 'purchase',
  kindMine: true,
  lines: {
    from: { value: 'Croma', sure: true, mine: true },
    date: { value: '2026-03-12', sure: false },
    length: { value: 'P2Y', sure: true },
    total: { value: '', sure: true, mine: true },
  },
};

test('details go along with the paper', () => {
  const documents = [doc('1', { details: read })];
  expect(readDocument(writeRecord({ ...vault, documents }, 'document.1'), '1').details).toEqual(read);
});

const changed = (changes: object) =>
  JSON.stringify({ ...JSON.parse(writeRecord(vault, 'document.1')), ...changes });

test.each([
  ['files/../../Library/x.pdf'],
  ['/etc/hosts'],
  ['pages/1.pdf'],
  ['files/2.pdf'],
  ['files/1'],
  [5],
])('a paper that wants to be stored at %s is refused', (file) => {
  expect(() => readDocument(changed({ file }), '1')).toThrow();
});

test.each([
  [{ id: '2' }],
  [{ name: '' }],
  [{ size: '5' }],
  [{ size: -1 }],
  [{ pageRatio: 0 }],
  [{ pageRatio: null }],
  [{ folderId: undefined }],
  [{ mimeType: 1 }],
])('a paper with %j is refused', (changes) => {
  expect(() => readDocument(changed(changes), '1')).toThrow();
});

test.each([
  [undefined],
  ['Croma'],
  [{}],
  [{ kind: 'toString', lines: {} }],
  [{ kind: 'purchase' }],
  [{ kind: 'purchase', lines: { date: '2026-03-12' } }],
  [{ kind: 'purchase', lines: { date: { value: '12 March', sure: true } } }],
  [{ kind: 'purchase', lines: { date: { value: '2026-02-30', sure: true } } }],
  [{ kind: 'purchase', lines: { length: { value: 'P2W', sure: true } } }],
  [{ kind: 'purchase', lines: { total: { value: 5, sure: true } } }],
  [{ kind: 'purchase', lines: { total: { value: '₹5' } } }],
])('a paper whose details are %j is still a paper, with none of its own', (details) => {
  const paper = readDocument(changed({ details }), '1');
  expect(paper.name).toBe('Bill');
  expect(paper.details).toBeUndefined();
});

test('a line that only a later version of the app knows is left out', () => {
  const details = { kind: 'bill', lines: { total: { value: '₹5', sure: true }, tax: { value: '₹1', sure: true } } };
  expect(readDocument(changed({ details }), '1').details).toEqual({
    kind: 'bill',
    lines: { total: { value: '₹5', sure: true } },
  });
});

test('a paper whose own folder cannot be read is still a paper', () => {
  expect(readDocument(changed({ folder: { id: 'a' } }), '1').folder).toBeNull();
});

test.each([
  ['{"id":"a","name":"Car","color":"neon","createdAt":3}'],
  ['{"id":"a","name":"Car","color":"toString","createdAt":3}'],
  ['{"id":"a","na'],
  ['null'],
  [''],
])(
  'a folder that says %s is refused',
  (text) => {
    expect(() => readFolder(text, 'a')).toThrow();
  }
);
