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
    folder: { id: 'a', name: 'Car', color: 'sky', createdAt: 3 },
  });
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
