import { configureStore } from '@reduxjs/toolkit';

import { noteChanges } from './note-changes';
import { documentsToKeep, removeFolder } from './remove-folder';
import { rootReducer } from './root';
import { doc, folder, stateWith } from './test-fixtures';
import type { Folder, VaultDocument } from './types';
import { undoEnded } from './undo-slice';
import {
  documentMoved,
  documentRemoved,
  documentsAdded,
  folderAdded,
  folderRestored,
  vaultCleared,
} from './vault-slice';

const folders = [folder('a'), folder('b', { sort: 'name' }), folder('c')];
const documents = [
  doc('1', { addedAt: 1 }),
  doc('2', { folderId: 'b', addedAt: 2 }),
  doc('3', { addedAt: 3 }),
  doc('4', { folderId: 'b', addedAt: 4 }),
];

function storeWith(allFolders: Folder[] = folders, all: VaultDocument[] = documents) {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: stateWith(allFolders, all),
    middleware: (defaults) => defaults().concat(noteChanges(() => 5)),
  });
  const undo = () => store.dispatch(folderRestored(store.getState().undo.folder!));
  return { store, undo };
}

const ids = (list: { id: string }[]) => list.map(({ id }) => id);

test('undo brings back a folder with its papers, in the same places', () => {
  const { store, undo } = storeWith();
  store.dispatch(removeFolder('b'));
  expect(ids(store.getState().vault.folders)).toEqual(['a', 'c']);
  expect(ids(store.getState().vault.documents)).toEqual(['1', '3']);
  undo();
  expect(store.getState().vault).toEqual({ folders, documents });
  expect(store.getState().undo.folder).toBeNull();
});

test('undo brings papers back from the folder they were moved to', () => {
  const { store, undo } = storeWith();
  store.dispatch(removeFolder('b', 'a'));
  undo();
  expect(store.getState().vault).toEqual({ folders, documents });
});

test('undo leaves alone what happened to moved papers since', () => {
  const { store, undo } = storeWith();
  store.dispatch(removeFolder('b', 'a'));
  store.dispatch(documentMoved({ id: '2', folderId: 'c' }));
  store.dispatch(documentRemoved('4'));
  undo();
  const { vault } = store.getState();
  expect(vault.documents.find((d) => d.id === '2')?.folderId).toBe('c');
  expect(ids(vault.documents)).toEqual(['1', '2', '3']);
});

test('undo adds nothing twice when another phone brought it back already', () => {
  const { store, undo } = storeWith();
  store.dispatch(removeFolder('b'));
  store.dispatch(folderAdded(folders[1]));
  store.dispatch(documentsAdded([documents[1]]));
  undo();
  expect(ids(store.getState().vault.folders)).toEqual(['a', 'c', 'b']);
  expect(ids(store.getState().vault.documents)).toEqual(['1', '2', '3', '4']);
});

test('the undo counts as later than the deletion, so it wins on other phones', () => {
  const { store, undo } = storeWith();
  store.dispatch(removeFolder('b'));
  expect(store.getState().sync.versions).toMatchObject({
    'folder.b': { stamp: expect.stringMatching(/^5-/), deleted: true },
    'document.2': { stamp: expect.stringMatching(/^5-/), deleted: true },
  });
  undo();
  const { versions } = store.getState().sync;
  expect(versions['folder.b']).toEqual({ stamp: expect.stringMatching(/^6-/) });
  expect(versions['document.2']).toEqual({ stamp: expect.stringMatching(/^6-/) });
});

test('the files of deleted papers are kept until it cannot be undone', () => {
  const { store } = storeWith();
  store.dispatch(removeFolder('b'));
  expect(ids(documentsToKeep(store.getState())).sort()).toEqual(['1', '2', '3', '4']);
  store.dispatch(undoEnded());
  expect(ids(documentsToKeep(store.getState()))).toEqual(['1', '3']);
});

test('a moved paper that is deleted afterwards is not kept', () => {
  const { store } = storeWith();
  store.dispatch(removeFolder('b', 'a'));
  store.dispatch(documentRemoved('2'));
  expect(ids(documentsToKeep(store.getState()))).toEqual(['1', '3', '4']);
});

test('deleting another folder, or everything, ends the undo', () => {
  const { store } = storeWith();
  store.dispatch(removeFolder('b'));
  store.dispatch(removeFolder('a'));
  expect(store.getState().undo.folder?.folder.id).toBe('a');
  expect(ids(documentsToKeep(store.getState()))).toEqual(['1', '3']);
  store.dispatch(vaultCleared());
  expect(store.getState().undo.folder).toBeNull();
});

test('a folder another phone deleted first is not offered back', () => {
  const { store } = storeWith();
  store.dispatch(removeFolder('gone'));
  expect(store.getState().undo.folder).toBeNull();
});
