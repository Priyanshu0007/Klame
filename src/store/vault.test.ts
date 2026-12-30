import { rootReducer } from './root';
import {
  documentMoved,
  documentOpened,
  documentRemoved,
  documentRenamed,
  documentsAdded,
  folderAdded,
  folderEdited,
  folderRemoved,
  folderSortSet,
  vaultCleared,
} from './vault-slice';
import { doc, folder, stateWith } from './test-fixtures';

test('a new vault starts with the four seeded folders', () => {
  const { folders, documents } = rootReducer(undefined, { type: 'init' }).vault;
  expect(folders.map((f) => [f.name, f.color])).toEqual([
    ['Invoices', 'gold'],
    ['Insurance', 'fern'],
    ['Receipts', 'tomato'],
    ['Warranties', 'sky'],
  ]);
  expect(documents).toEqual([]);
});

test('removing a folder with moveTo keeps its documents in the other folder', () => {
  const before = stateWith([folder('a'), folder('b')], [doc('1'), doc('2', { folderId: 'b' })]);
  const { vault } = rootReducer(before, folderRemoved({ id: 'a', moveTo: 'b' }));
  expect(vault.folders.map((f) => f.id)).toEqual(['b']);
  expect(vault.documents.map((d) => d.folderId)).toEqual(['b', 'b']);
});

test('removing a folder without moveTo removes its documents only', () => {
  const before = stateWith([folder('a'), folder('b')], [doc('1'), doc('2', { folderId: 'b' })]);
  const { vault } = rootReducer(before, folderRemoved({ id: 'a' }));
  expect(vault.documents.map((d) => d.id)).toEqual(['2']);
});

test('folders can be added, edited and given their own sort', () => {
  let state = stateWith([], []);
  state = rootReducer(state, folderAdded(folder('a', { name: 'Car' })));
  state = rootReducer(state, folderEdited({ id: 'a', name: 'Bike', color: 'lilac' }));
  state = rootReducer(state, folderSortSet({ id: 'a', sort: 'name' }));
  expect(state.vault.folders).toEqual([
    folder('a', { name: 'Bike', color: 'lilac', sort: 'name' }),
  ]);
});

test('documents can be added, renamed, moved, opened and removed', () => {
  let state = stateWith([folder('a'), folder('b')], []);
  state = rootReducer(state, documentsAdded([doc('1'), doc('2')]));
  state = rootReducer(state, documentRenamed({ id: '1', name: 'Bill' }));
  state = rootReducer(state, documentMoved({ id: '1', folderId: 'b' }));
  state = rootReducer(state, documentOpened({ id: '1', at: 42 }));
  state = rootReducer(state, documentRemoved('2'));
  expect(state.vault.documents).toEqual([
    doc('1', { name: 'Bill', folderId: 'b', openedAt: 42 }),
  ]);
});

test.each([
  folderEdited({ id: 'gone', name: 'Bike', color: 'lilac' }),
  folderSortSet({ id: 'gone', sort: 'name' }),
  folderRemoved({ id: 'gone' }),
  documentRenamed({ id: 'gone', name: 'Bill' }),
  documentMoved({ id: 'gone', folderId: 'a' }),
  documentOpened({ id: 'gone', at: 42 }),
  documentRemoved('gone'),
])('$type changes nothing when another phone just deleted it', (action) => {
  const before = stateWith([folder('a')], [doc('1')]);
  expect(rootReducer(before, action).vault).toEqual(before.vault);
});

test('clearing brings back the seeded folders and keeps settings', () => {
  const before = stateWith([folder('a')], [doc('1')], { theme: 'dark' });
  const after = rootReducer(before, vaultCleared());
  expect(after.vault.folders).toHaveLength(4);
  expect(after.vault.documents).toEqual([]);
  expect(after.settings.theme).toBe('dark');
});
