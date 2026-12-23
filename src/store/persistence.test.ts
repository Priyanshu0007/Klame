import { loadState, saveState } from './persistence';
import { rootReducer } from './root';
import { doc, folder, stateWith } from './test-fixtures';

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
  expect(loadState(storage)).toEqual(state);
});

test('nothing saved loads as empty', () => {
  expect(loadState(memoryStorage())).toEqual({});
});

test.each([['{broken'], ['null'], ['{"vault":{"folders":"x"}}'], ['{"vault":{"folders":[null],"documents":[]}}']])(
  'unreadable data %s is set aside and the app starts fresh',
  (raw) => {
    const storage = memoryStorage({ 'vault:v1': raw });
    expect(loadState(storage)).toEqual({});
    expect(storage.getString('vault:unreadable')).toBe(raw);
  }
);

test('missing or unknown settings fall back to defaults', () => {
  const defaults = rootReducer(undefined, { type: 'init' }).settings;
  const vault = { folders: [folder('a')], documents: [] };
  const storage = memoryStorage({
    'vault:v1': JSON.stringify({ vault, settings: { theme: 'neon' } }),
  });
  expect(loadState(storage)).toEqual({ vault, settings: defaults });
});
