import { configureStore } from '@reduxjs/toolkit';
import { AppState } from 'react-native';

import { rootReducer } from '@/store/root';
import { autoSyncSet } from '@/store/settings-slice';
import { everythingErased, syncTurnedOn } from '@/store/sync-slice';
import { doc, folder, stateWith } from '@/store/test-fixtures';
import { documentsAdded } from '@/store/vault-slice';

import { checkAccount, signIn } from './account';
import { cloud, forgetToken, uploadsLeft } from './cloud';
import { SyncError } from './sync-once';

import { chooseAutoSync, startSync, syncNow, turnOffSync, turnOnSync } from './index';

let mockItemsChanged = () => {};
let mockStore: ReturnType<typeof newStore>;
const newStore = () =>
  configureStore({
    reducer: rootReducer,
    preloadedState: stateWith([folder('a', { createdAt: 5 })], [doc('1', { addedAt: 5 })]),
  });

jest.mock('@/store', () => ({
  get store() {
    return mockStore;
  },
  onItemsChanged: (_: number, callback: () => void) => {
    mockItemsChanged = callback;
    return () => {};
  },
}));
jest.mock('@/files/vault-files', () => ({
  hasFile: () => true,
  importDeps: { readFirstPage: async () => ({ page: null }) },
}));
jest.mock('./account', () => ({ checkAccount: jest.fn(), signIn: jest.fn() }));
jest.mock('./cloud', () => ({
  connect: jest.fn(),
  forgetToken: jest.fn(),
  uploadsLeft: jest.fn(async () => null),
  cloud: {
    list: jest.fn(),
    read: jest.fn(),
    write: jest.fn(),
    remove: jest.fn(),
    upload: jest.fn(),
    download: jest.fn(),
  },
}));

const status = () => mockStore.getState().syncStatus;
const list = jest.mocked(cloud.list);

beforeEach(() => {
  jest.clearAllMocks();
  mockStore = newStore();
  list.mockResolvedValue([]);
  jest.mocked(checkAccount).mockResolvedValue('same');
  jest.mocked(forgetToken).mockResolvedValue(false);
});

test('nothing happens while sync is off', async () => {
  await syncNow();
  expect(checkAccount).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
});

test('turning it on sends what is on the phone, and says when it is done', async () => {
  jest.mocked(signIn).mockResolvedValue('me@example.com');
  await turnOnSync();
  await syncNow();
  expect(mockStore.getState().sync).toMatchObject({ on: true, account: 'me@example.com' });
  expect(cloud.upload).toHaveBeenCalledWith(
    expect.stringMatching(/^paper\.1\./),
    expect.objectContaining({ file: 'files/1.pdf' })
  );
  expect(status()).toEqual({ kind: 'idle' });
});

test('a paper added to a folder just as it was deleted elsewhere gets a folder again', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  mockStore.dispatch(documentsAdded([doc('2', { folderId: 'gone', addedAt: 6 })]));
  await syncNow();
  expect(mockStore.getState().vault.folders).toContainEqual(
    expect.objectContaining({ id: 'gone', name: 'Papers' })
  );
});

test('closing the sign in leaves sync off, without a complaint', async () => {
  jest.mocked(signIn).mockResolvedValue(null);
  await turnOnSync();
  expect(mockStore.getState().sync.on).toBe(false);
  expect(status()).toEqual({ kind: 'idle' });
});

test('a sign in that fails says why', async () => {
  jest.mocked(signIn).mockRejectedValue(new SyncError('offline'));
  await turnOnSync();
  expect(mockStore.getState().sync.on).toBe(false);
  expect(status()).toEqual({ kind: 'problem', problem: 'offline' });
});

test('an app that Google does not know is not blamed on the account by the next sync', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  jest.mocked(signIn).mockRejectedValue(new SyncError('notSetUp'));
  list.mockRejectedValue(new SyncError('signIn'));
  await turnOnSync();
  // Closing Google's screen brings the app back, and that starts a sync.
  await syncNow();
  expect(status()).toEqual({ kind: 'problem', problem: 'notSetUp' });
});

test('nor by a sync that was running already', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  jest.mocked(signIn).mockRejectedValue(new SyncError('notSetUp'));
  list.mockImplementation(async () => {
    await turnOnSync();
    throw new SyncError('signIn');
  });
  await syncNow();
  expect(status()).toEqual({ kind: 'problem', problem: 'notSetUp' });
});

test('with another account on the phone, sync turns off before any file moves', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  jest.mocked(checkAccount).mockResolvedValue('changed');
  await syncNow();
  expect(mockStore.getState().sync.on).toBe(false);
  expect(status()).toEqual({ kind: 'problem', problem: 'accountChanged' });
  for (const work of Object.values(cloud)) expect(work).not.toHaveBeenCalled();
});

test('a refused token is replaced once, and then the person is asked', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  jest.mocked(forgetToken).mockResolvedValue(true);
  list.mockRejectedValueOnce(new SyncError('signIn'));
  await syncNow();
  expect(status()).toEqual({ kind: 'idle' });

  list.mockRejectedValue(new SyncError('signIn'));
  list.mockClear();
  await syncNow();
  expect(list).toHaveBeenCalledTimes(2);
  expect(status()).toEqual({ kind: 'problem', problem: 'signIn' });
  expect(mockStore.getState().sync.on).toBe(true);
});

test('asking again during a sync starts one more after it, not one beside it', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  let running = 0;
  let most = 0;
  list.mockImplementation(async () => {
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running -= 1;
    return [];
  });
  await Promise.all([syncNow(), syncNow(), syncNow()]);
  expect(most).toBe(1);
  expect(list).toHaveBeenCalledTimes(2);
});

test('turning it off stops a sync that is running', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  jest.mocked(cloud.upload).mockImplementationOnce(async () => turnOffSync());
  await syncNow();
  expect(cloud.upload).toHaveBeenCalledTimes(1);
  expect(mockStore.getState().sync).toMatchObject({ on: false, account: null });
  expect(status()).toEqual({ kind: 'idle' });
});

describe('syncing by itself', () => {
  let comeBack: () => void;
  let stopSync: () => void;
  const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
  const begin = async () => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      comeBack = () => listener('active');
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    stopSync = startSync();
    await settled();
  };
  afterEach(() => stopSync());

  test('it does when the app opens or comes back, and after a change', async () => {
    mockStore.dispatch(syncTurnedOn('mine'));
    await begin();
    expect(list).toHaveBeenCalledTimes(1);
    comeBack();
    await settled();
    expect(list).toHaveBeenCalledTimes(2);
    mockItemsChanged();
    await settled();
    expect(list).toHaveBeenCalledTimes(3);
  });

  test('it does not when the person wants to do it, until they ask', async () => {
    mockStore.dispatch(syncTurnedOn('mine'));
    mockStore.dispatch(autoSyncSet(false));
    await begin();
    comeBack();
    mockItemsChanged();
    await settled();
    expect(list).not.toHaveBeenCalled();
    await syncNow();
    expect(list).toHaveBeenCalledTimes(1);
  });

  test('it still finishes deleting everything, which was asked for', async () => {
    mockStore.dispatch(syncTurnedOn('mine'));
    mockStore.dispatch(autoSyncSet(false));
    mockStore.dispatch(everythingErased({ at: 9, versions: {} }));
    await begin();
    expect(list).toHaveBeenCalledTimes(1);
    expect(mockStore.getState().sync.erasedAt).toBe(0);
    comeBack();
    await settled();
    expect(list).toHaveBeenCalledTimes(1);
  });

  test('choosing it again catches up at once', async () => {
    mockStore.dispatch(syncTurnedOn('mine'));
    mockStore.dispatch(autoSyncSet(false));
    await begin();
    chooseAutoSync(true);
    await settled();
    expect(mockStore.getState().settings.autoSync).toBe(true);
    expect(list).toHaveBeenCalledTimes(1);
  });
});

test('it notes when a sync was finished, and not when one failed', async () => {
  mockStore.dispatch(syncTurnedOn('mine'));
  list.mockRejectedValueOnce(new SyncError('offline'));
  await syncNow();
  expect(mockStore.getState().sync.syncedAt).toBeNull();
  const before = Date.now();
  await syncNow();
  expect(mockStore.getState().sync.syncedAt).toBeGreaterThanOrEqual(before);
});

test('it is not up to date before iCloud has sent everything', async () => {
  jest.useFakeTimers();
  try {
    mockStore.dispatch(syncTurnedOn('mine'));
    const left = jest.mocked(uploadsLeft);
    left.mockResolvedValueOnce({ waiting: 2, full: false }).mockResolvedValueOnce({ waiting: 0, full: false });
    await syncNow();
    await jest.advanceTimersByTimeAsync(0);
    expect(status()).toEqual({ kind: 'sending', waiting: 2 });
    await jest.advanceTimersByTimeAsync(3000);
    expect(status()).toEqual({ kind: 'idle' });
    await jest.advanceTimersByTimeAsync(30_000);
    expect(left).toHaveBeenCalledTimes(2);

    left.mockResolvedValueOnce({ waiting: 1, full: true });
    await syncNow();
    await jest.advanceTimersByTimeAsync(0);
    expect(status()).toEqual({ kind: 'problem', problem: 'cloudFull' });
  } finally {
    jest.useRealTimers();
  }
});
