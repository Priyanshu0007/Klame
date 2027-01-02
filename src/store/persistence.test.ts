import { loadState, recordsWereLost, saveState } from './persistence';
import { rootReducer } from './root';
import { scanPageAdded, scanNamed } from './scan-slice';
import { doc, folder, scanPage, stateWith } from './test-fixtures';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getString: (key: string) => map.get(key),
    set: (key: string, value: string) => void map.set(key, value),
  };
};

test('saving then loading returns the same state', () => {
  const storage = memoryStorage();
  const state = stateWith([folder('a', { sort: 'name' })], [doc('1')], { theme: 'dark' });
  saveState(storage, state);
  const { vault, settings, sync } = state;
  expect(loadState(storage, true)).toEqual({ vault, settings, sync });
});

test('details are kept, and papers from before there were any still load', () => {
  const storage = memoryStorage();
  const read = doc('2', { details: { kind: 'bill', lines: { due: { value: '2026-04-05', sure: false } } } });
  saveState(storage, stateWith([folder('a')], [doc('1'), read]));
  expect(loadState(storage, true).vault?.documents).toEqual([doc('1'), read]);
});

test('sync goes on after the app starts again', () => {
  const storage = memoryStorage();
  const sync = {
    on: true,
    account: 'me@example.com',
    versions: { 'document.1': { stamp: '5-ab', deleted: true as const } },
    erasedAt: 4,
    syncedAt: 6,
  };
  saveState(storage, { ...stateWith([folder('a')], []), sync });
  expect(loadState(storage, true).sync).toEqual(sync);
});

test.each([[undefined], [null], ['on'], [{ on: true, versions: { 'document.1': 5 } }], [{ on: true, versions: null }]])(
  'records saved with %j for sync still load, with sync off',
  (sync) => {
    const vault = { folders: [folder('a')], documents: [doc('1')] };
    const loaded = loadState(memoryStorage({ 'vault:v1': JSON.stringify({ vault, sync }) }), true);
    expect(loaded.vault).toEqual(vault);
    expect(loaded.sync).toEqual({ on: false, account: null, versions: {}, erasedAt: 0, syncedAt: null });
  }
);

test('nothing saved loads as empty', () => {
  expect(loadState(memoryStorage(), false)).toEqual({});
});

test('files with no saved records mean the records were lost', () => {
  const storage = memoryStorage();
  loadState(storage, true);
  expect(recordsWereLost(storage)).toBe(true);
});

test('a first launch has lost nothing', () => {
  const storage = memoryStorage();
  loadState(storage, false);
  expect(recordsWereLost(storage)).toBe(false);
});

test('records stay lost after the app starts fresh and saves again', () => {
  const storage = memoryStorage({ 'vault:v1': '{broken' });
  loadState(storage, true);
  saveState(storage, stateWith([folder('a')], []));
  loadState(storage, true);
  expect(recordsWereLost(storage)).toBe(true);
});

test('readable records are not lost', () => {
  const storage = memoryStorage();
  saveState(storage, stateWith([folder('a')], [doc('1')]));
  loadState(storage, true);
  expect(recordsWereLost(storage)).toBe(false);
});

test.each([['{broken'], ['null'], ['{"vault":{"folders":"x"}}'], ['{"vault":{"folders":[null],"documents":[]}}']])(
  'unreadable data %s is set aside and the app starts fresh',
  (raw) => {
    const storage = memoryStorage({ 'vault:v1': raw });
    expect(loadState(storage, true)).toEqual({});
    expect(storage.getString('vault:unreadable')).toBe(raw);
  }
);

test('missing or unknown settings fall back to defaults', () => {
  const { settings: defaults, sync } = rootReducer(undefined, { type: 'init' });
  const vault = { folders: [folder('a')], documents: [] };
  const storage = memoryStorage({
    'vault:v1': JSON.stringify({ vault, settings: { theme: 'neon' } }),
  });
  expect(loadState(storage, true)).toEqual({ vault, settings: defaults, sync });
});

test('settings saved before there was a camera take pages by themselves', () => {
  const vault = { folders: [folder('a')], documents: [] };
  const saved = (settings: object) => memoryStorage({ 'vault:v1': JSON.stringify({ vault, settings }) });
  const old = { theme: 'dark', defaultSort: 'name' };
  expect(loadState(saved(old), true).settings).toMatchObject({ ...old, autoCapture: true });
  expect(loadState(saved({ ...old, autoCapture: false }), true).settings?.autoCapture).toBe(false);
});

test('sync goes by itself unless the person chose otherwise', () => {
  const vault = { folders: [folder('a')], documents: [] };
  const autoSync = (settings: object) =>
    loadState(memoryStorage({ 'vault:v1': JSON.stringify({ vault, settings }) }), true).settings?.autoSync;
  expect(autoSync({ theme: 'dark' })).toBe(true);
  expect(autoSync({ autoSync: false })).toBe(false);
});

test('pages that are not saved yet are never written down', () => {
  const storage = memoryStorage();
  let state = stateWith([folder('a')], []);
  state = rootReducer(rootReducer(state, scanPageAdded(scanPage('secret'))), scanNamed('Secret name'));
  saveState(storage, state);
  expect(storage.getString('vault:v1')).not.toMatch(/secret/i);
});
