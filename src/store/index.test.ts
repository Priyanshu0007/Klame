import type { AppStateStatus } from 'react-native';

import * as mockFileSystem from '@/files/test-file-system';

import { removeFolder } from './remove-folder';
import { scanPageAdded } from './scan-slice';
import { themeSet } from './settings-slice';
import { itemsChanged, syncTurnedOn } from './sync-slice';
import { doc, folder, scanPage, stateWith } from './test-fixtures';
import { undoEnded } from './undo-slice';
import { documentRemoved, documentRenamed, documentsAdded, folderAdded, vaultSynced } from './vault-slice';

const mockSaved = new Map<string, string>();
const mockWrite = jest.fn((key: string, value: string) => void mockSaved.set(key, value));
let mockAppState = (_: AppStateStatus) => {};

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (key: string) => mockSaved.get(key),
    set: (key: string, value: string) => mockWrite(key, value),
    clearAll: () => mockSaved.clear(),
  }),
}));
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (_: string, listener: typeof mockAppState) => {
      mockAppState = listener;
    },
  },
  Platform: { OS: 'ios' },
}));
// Not required again for each start, so the disk stays when the app does not.
jest.mock('expo-file-system', () => mockFileSystem);
jest.mock('expo-image', () => ({ Image: { clearMemoryCache: jest.fn() } }));
jest.mock('pdf-pages', () => ({}));

const { disk } = mockFileSystem;

/** Starts the app with what is saved and stored. */
function startApp() {
  let started!: typeof import('./index');
  jest.isolateModules(() => {
    started = require('./index');
  });
  mockWrite.mockClear();
  return started;
}

function save(state: ReturnType<typeof stateWith>) {
  const { vault, settings, sync } = state;
  mockSaved.set('vault:v1', JSON.stringify({ vault, settings, sync }));
}
const saved = () => JSON.parse(mockSaved.get('vault:v1') ?? 'null');
const files = () => [...disk.files.keys()];

beforeEach(() => {
  jest.useFakeTimers();
  mockSaved.clear();
  disk.clear();
});

test('a change is saved a moment later, and changes close together only once', async () => {
  const { store } = startApp();
  store.dispatch(folderAdded(folder('taxes')));
  await jest.advanceTimersByTimeAsync(200);
  store.dispatch(themeSet('dark'));
  await jest.advanceTimersByTimeAsync(200);
  expect(mockWrite).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(50);
  expect(mockWrite).toHaveBeenCalledTimes(1);
  expect(saved().settings.theme).toBe('dark');
  expect(saved().vault.folders).toContainEqual(folder('taxes'));
});

test('leaving the app saves at once, because the system may end it', () => {
  const { store } = startApp();
  store.dispatch(folderAdded(folder('taxes')));
  mockAppState('background');
  expect(saved().vault.folders).toContainEqual(folder('taxes'));
});

test('coming back to the app writes nothing', () => {
  const { store } = startApp();
  store.dispatch(folderAdded(folder('taxes')));
  mockAppState('active');
  expect(mockWrite).not.toHaveBeenCalled();
});

test('leaving the app without a change writes nothing', () => {
  startApp();
  mockAppState('background');
  expect(mockWrite).not.toHaveBeenCalled();
});

test('a scan that is not finished is not written down', async () => {
  const { store } = startApp();
  store.dispatch(scanPageAdded(scanPage('page')));
  await jest.advanceTimersByTimeAsync(1000);
  mockAppState('background');
  expect(mockWrite).not.toHaveBeenCalled();
});

test('the app starts with what was saved', () => {
  save(stateWith([folder('taxes')], [doc('1', { folderId: 'taxes' })], { theme: 'dark' }));
  const { vault, settings } = startApp().store.getState();
  expect(vault.folders).toEqual([folder('taxes')]);
  expect(vault.documents).toEqual([doc('1', { folderId: 'taxes' })]);
  expect(settings.theme).toBe('dark');
});

test('a removed paper loses its file only once the records no longer have it', async () => {
  save(stateWith([folder('a')], [doc('1'), doc('2')]));
  disk.files.set('app/Documents/files/1.pdf', 100).set('app/Documents/files/2.pdf', 100);
  const { store } = startApp();
  let filesAtSaving: string[] = [];
  mockWrite.mockImplementationOnce((key, value) => {
    filesAtSaving = files();
    mockSaved.set(key, value);
  });

  store.dispatch(documentRemoved('1'));
  expect(files()).toHaveLength(2);
  await jest.advanceTimersByTimeAsync(250);
  expect(filesAtSaving).toHaveLength(2);
  expect(saved().vault.documents).toEqual([doc('2')]);
  expect(files()).toEqual(['app/Documents/files/2.pdf']);
});

test('the papers of a deleted folder lose their files once it cannot be undone', async () => {
  save(stateWith([folder('a'), folder('b')], [doc('1', { folderId: 'a' })]));
  disk.files.set('app/Documents/files/1.pdf', 100);
  const { store } = startApp();
  store.dispatch(removeFolder('a'));
  await jest.advanceTimersByTimeAsync(250);
  expect(saved().vault.documents).toEqual([]);
  expect(files()).toHaveLength(1);
  store.dispatch(undoEnded());
  await jest.advanceTimersByTimeAsync(250);
  expect(files()).toEqual([]);
});

test('an app that ended before that removes the files at the next start', () => {
  save(stateWith([folder('a'), folder('b')], [doc('1', { folderId: 'a' })]));
  disk.files.set('app/Documents/files/1.pdf', 100);
  const { store } = startApp();
  store.dispatch(removeFolder('a'));
  mockAppState('background');
  expect(files()).toHaveLength(1);
  startApp();
  expect(files()).toEqual([]);
});

test('files that an interrupted import left behind go at the next start', () => {
  save(stateWith([folder('a')], [doc('1')]));
  disk.files.set('app/Documents/files/1.pdf', 100).set('app/Documents/files/half.pdf', 5);
  startApp();
  expect(files()).toEqual(['app/Documents/files/1.pdf']);
});

test('without its records, a file may be the only copy of a paper, so it stays', () => {
  disk.files.set('app/Documents/files/1.pdf', 100);
  startApp();
  startApp();
  expect(files()).toEqual(['app/Documents/files/1.pdf']);
});

test('deleting everything leaves the starter folders, no papers and no files', () => {
  save({
    ...stateWith([folder('taxes')], [doc('1', { folderId: 'taxes' })]),
    sync: { on: true, account: 'mine', versions: {}, erasedAt: 0, syncedAt: 5 },
  });
  disk.files.set('app/Documents/files/1.pdf', 100);
  const { store, deleteVault } = startApp();
  deleteVault(false);
  expect(store.getState().vault.folders.map((f) => f.name)).toEqual([
    'Invoices',
    'Insurance',
    'Receipts',
    'Warranties',
  ]);
  expect(saved().vault.documents).toEqual([]);
  expect(saved().sync).toMatchObject({ on: false, account: null });
  expect(files()).toEqual([]);
});

test('deleting everything everywhere stays noted for the next sync', () => {
  jest.setSystemTime(5000);
  const { store, deleteVault } = startApp();
  store.dispatch(syncTurnedOn('mine'));
  deleteVault(true);
  const { sync } = saved();
  expect(sync).toMatchObject({ on: true, account: 'mine', erasedAt: 5000 });
  // Without a new version, a starter folder deleted on another phone would vanish here again.
  expect(Object.keys(sync.versions).sort()).toEqual([
    'folder.insurance',
    'folder.invoices',
    'folder.receipts',
    'folder.warranties',
  ]);
});

test('deleting everything also ends the caution about lost records', () => {
  disk.files.set('app/Documents/files/1.pdf', 100);
  startApp().deleteVault(false);
  disk.files.set('app/Documents/files/half.pdf', 5);
  startApp();
  expect(files()).toEqual([]);
});

test('sync hears about changes once they stop', async () => {
  save(stateWith([folder('a')], [doc('1')]));
  const { store, onItemsChanged } = startApp();
  const changed = jest.fn();
  const stop = onItemsChanged(1000, changed);

  store.dispatch(documentRenamed({ id: '1', name: 'Bill' }));
  await jest.advanceTimersByTimeAsync(900);
  store.dispatch(itemsChanged({}));
  await jest.advanceTimersByTimeAsync(900);
  expect(changed).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(100);
  expect(changed).toHaveBeenCalledTimes(1);

  stop();
  store.dispatch(itemsChanged({}));
  await jest.advanceTimersByTimeAsync(1000);
  expect(changed).toHaveBeenCalledTimes(1);
});

test('tells when papers are added here, but not when they come from another phone', () => {
  const { store, onPapersAdded } = startApp();
  const added = jest.fn();
  const stop = onPapersAdded(added);
  store.dispatch(documentsAdded([doc('1'), doc('2')]));
  expect(added.mock.calls).toEqual([[['1', '2']]]);
  store.dispatch(vaultSynced({ folders: [folder('a')], documents: [doc('3')], versions: {} }));
  stop();
  store.dispatch(documentsAdded([doc('4')]));
  expect(added).toHaveBeenCalledTimes(1);
});
