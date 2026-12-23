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
  const { vault, settings } = state;
  expect(loadState(storage, true)).toEqual({ vault, settings });
});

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
  const defaults = rootReducer(undefined, { type: 'init' }).settings;
  const vault = { folders: [folder('a')], documents: [] };
  const storage = memoryStorage({
    'vault:v1': JSON.stringify({ vault, settings: { theme: 'neon' } }),
  });
  expect(loadState(storage, true)).toEqual({ vault, settings: defaults });
});

test('settings saved before there was a camera take pages by themselves', () => {
  const vault = { folders: [folder('a')], documents: [] };
  const saved = (settings: object) => memoryStorage({ 'vault:v1': JSON.stringify({ vault, settings }) });
  const old = { theme: 'dark', defaultSort: 'name' };
  expect(loadState(saved(old), true).settings).toEqual({ ...old, autoCapture: true });
  expect(loadState(saved({ ...old, autoCapture: false }), true).settings?.autoCapture).toBe(false);
});

test('pages that are not saved yet are never written down', () => {
  const storage = memoryStorage();
  let state = stateWith([folder('a')], []);
  state = rootReducer(rootReducer(state, scanPageAdded(scanPage('secret'))), scanNamed('Secret name'));
  saveState(storage, state);
  expect(storage.getString('vault:v1')).not.toMatch(/secret/i);
});
