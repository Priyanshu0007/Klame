import { configureStore } from '@reduxjs/toolkit';

import { timeOf } from '@/sync/versions';

import { noteChanges } from './note-changes';
import { rootReducer } from './root';
import { doc, folder, stateWith } from './test-fixtures';
import { documentOpened, documentRenamed, folderRemoved, vaultSynced } from './vault-slice';

const storeWith = (...state: Parameters<typeof stateWith>) =>
  configureStore({
    reducer: rootReducer,
    preloadedState: stateWith(...state),
    middleware: (defaults) => defaults().concat(noteChanges(() => 1000)),
  });

test('a renamed paper gets a version from when it was renamed', () => {
  const store = storeWith([folder('a')], [doc('1'), doc('2')]);
  store.dispatch(documentRenamed({ id: '1', name: 'Bill' }));
  const { versions } = store.getState().sync;
  expect(Object.keys(versions)).toEqual(['document.1']);
  expect(timeOf(versions['document.1'].stamp)).toBe(1000);
  expect(versions['document.1'].deleted).toBeUndefined();
});

test('deleting a folder with its papers notes each of them as deleted', () => {
  const store = storeWith([folder('a'), folder('b')], [doc('1'), doc('2', { folderId: 'b' })]);
  store.dispatch(folderRemoved({ id: 'a' }));
  expect(store.getState().sync.versions).toEqual({
    'folder.a': { stamp: expect.any(String), deleted: true },
    'document.1': { stamp: expect.any(String), deleted: true },
  });
});

test('opening a paper notes nothing', () => {
  const store = storeWith([folder('a')], [doc('1')]);
  store.dispatch(documentOpened({ id: '1', at: 5 }));
  expect(store.getState().sync.versions).toEqual({});
});

test('what comes from the cloud keeps the versions it came with', () => {
  const store = storeWith([folder('a')], [doc('1')]);
  const versions = { 'document.1': { stamp: '50-x', deleted: true as const } };
  store.dispatch(vaultSynced({ folders: [folder('a')], documents: [], versions }));
  expect(store.getState().sync.versions).toEqual(versions);
  expect(store.getState().vault.documents).toEqual([]);
});
