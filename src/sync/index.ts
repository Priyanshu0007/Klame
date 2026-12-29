import { AppState } from 'react-native';

import { hasFile, importDeps } from '@/files/vault-files';
import { deleteVault, onItemsChanged, store } from '@/store';
import { autoSyncSet } from '@/store/settings-slice';
import { syncFinished, syncTurnedOff, syncTurnedOn } from '@/store/sync-slice';
import { syncStatusChanged, type SyncStatus } from '@/store/sync-status-slice';
import { vaultSynced, type VaultState } from '@/store/vault-slice';

import { checkAccount, signIn } from './account';
import { cloud, connect, forgetToken, uploadsLeft } from './cloud';
import { mergeItems } from './merge';
import { problemOf } from './problem-of';
import { syncOnce, type Phone } from './sync-once';

/** Long enough that filing a few papers in a row is one sync. */
const AFTER_CHANGE = 2000;
const LOOK_AT_UPLOADS_EVERY = 3000;

const phone: Phone = {
  state() {
    const { vault, sync } = store.getState();
    return { vault, versions: sync.versions, erasedAt: sync.erasedAt };
  },
  receive(items) {
    const { vault, sync } = store.getState();
    // Merging also gives a folder to papers that were added to one just as it was deleted elsewhere.
    if (items.length === 0 && !hasLostPapers(vault)) return;
    store.dispatch(vaultSynced(mergeItems(vault, sync.versions, items, Date.now())));
  },
  hasPaper: ({ file, size }) => hasFile(file, size),
  // A paper whose first page cannot be drawn is still a paper.
  firstPage: ({ file, id, mimeType }) =>
    importDeps.readFirstPage(file, id, mimeType).then(
      ({ page }) => page,
      () => null
    ),
};

function hasLostPapers({ folders, documents }: VaultState) {
  const known = new Set(folders.map((f) => f.id));
  return documents.some((d) => !known.has(d.folderId));
}

let running: Promise<void> | null = null;
let again = false;
let stopper = new AbortController();

const show = (status: SyncStatus) => store.dispatch(syncStatusChanged(status));

/** Syncs when the app opens or comes back, and a moment after something changes, unless the person does it. */
export function startSync() {
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') syncByItself();
  });
  const stopListening = onItemsChanged(AFTER_CHANGE, syncByItself);
  syncByItself();
  return () => {
    appState.remove();
    stopListening();
  };
}

function syncByItself() {
  const { settings, sync } = store.getState();
  // Deleting everything was asked for, so it is finished either way.
  if (settings.autoSync || sync.erasedAt > 0) void syncNow();
}

/** Chosen again, it catches up at once. */
export function chooseAutoSync(auto: boolean) {
  store.dispatch(autoSyncSet(auto));
  if (auto) void syncNow();
}

/** One at a time. Asked during a sync, it runs once more after it, for what changed since. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncIfOn(stopper.signal);
    } while (again);
  })().finally(() => {
    running = null;
    if (store.getState().syncStatus.kind === 'idle') void followUploads(stopper.signal);
  });
  return running;
}

export async function turnOnSync() {
  try {
    const account = await signIn();
    if (!account) return;
    store.dispatch(syncTurnedOn(account));
  } catch (error) {
    show({ kind: 'problem', problem: problemOf(error) });
    return;
  }
  void syncNow();
}

/** The papers stay on the phone, and the copy stays in the cloud. */
export function turnOffSync() {
  stop();
  store.dispatch(syncTurnedOff());
  show({ kind: 'idle' });
}

/** `everywhere` also deletes them from the cloud and the other phones. Otherwise sync is turned off. */
export function deleteEverything(everywhere: boolean) {
  // What is on its way here must not arrive afterwards.
  stop();
  deleteVault(everywhere);
  show({ kind: 'idle' });
  if (everywhere) void syncNow();
}

function stop() {
  stopper.abort();
  stopper = new AbortController();
}

async function syncIfOn(signal: AbortSignal) {
  const { on, account, erasedAt } = store.getState().sync;
  if (!on || account === null) return;
  const wasNotSetUp = isNotSetUp();
  show({ kind: 'syncing', done: 0, total: 0 });
  try {
    if ((await checkAccount(account)) === 'changed') {
      store.dispatch(syncTurnedOff());
      show({ kind: 'problem', problem: 'accountChanged' });
      return;
    }
    connect(account);
    const { failed } = await withFreshToken(() =>
      syncOnce(cloud, phone, (done, total) => show({ kind: 'syncing', done, total }), signal)
    );
    if (failed > 0) {
      show({ kind: 'incomplete', failed });
      return;
    }
    store.dispatch(syncFinished({ erasedAt, at: Date.now() }));
    show({ kind: 'idle' });
  } catch (error) {
    if (signal.aborted) return;
    const problem = problemOf(error);
    // Only signing in finds out that Google does not know the app. To a sync it looks like a lost account.
    const notSetUp = problem === 'signIn' && (wasNotSetUp || isNotSetUp());
    show({ kind: 'problem', problem: notSetUp ? 'notSetUp' : problem });
  }
}

function isNotSetUp() {
  const { syncStatus } = store.getState();
  return syncStatus.kind === 'problem' && syncStatus.problem === 'notSetUp';
}

/** A token can be refused before its time. A new one may do; if not, the person has to sign in. */
async function withFreshToken<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (problemOf(error) !== 'signIn' || !(await forgetToken())) throw error;
    return work();
  }
}

let following = 0;

/** iCloud sends files in its own time. "Up to date" would be a promise it has not kept yet. */
async function followUploads(signal: AbortSignal) {
  const mine = ++following;
  const isWanted = () =>
    mine === following && !running && !signal.aborted && store.getState().sync.on;
  while (isWanted() && AppState.currentState !== 'background') {
    const uploads = await uploadsLeft().catch(() => null);
    if (!uploads || !isWanted()) return;
    if (uploads.full) return void show({ kind: 'problem', problem: 'cloudFull' });
    if (uploads.waiting === 0) return void show({ kind: 'idle' });
    show({ kind: 'sending', waiting: uploads.waiting });
    await new Promise((resolve) => setTimeout(resolve, LOOK_AT_UPLOADS_EVERY));
  }
}
