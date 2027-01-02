import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { AppState } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import { useDispatch, useSelector, useStore } from 'react-redux';

import {
  clearCopies,
  clearScans,
  clearTemporaryCopies,
  hasStoredFiles,
  removeDocumentFiles,
  sweepOrphans,
} from '@/files/vault-files';
import { folderKey, newStamp } from '@/sync/versions';

import { noteChanges } from './note-changes';
import { loadState, recordsWereLost, saveState } from './persistence';
import { documentsToKeep } from './remove-folder';
import { rootReducer, type RootState } from './root';
import { everythingErased, itemsChanged, syncForgotten } from './sync-slice';
import { documentsAdded, vaultCleared } from './vault-slice';

const SAVE_DELAY = 250;

const storage = createMMKV({ id: 'vault' });
const persistence = createListenerMiddleware<RootState>();

export const store = configureStore({
  reducer: rootReducer,
  preloadedState: loadState(storage, hasStoredFiles()),
  middleware: (defaults) => defaults().prepend(persistence.middleware).concat(noteChanges()),
});

let saved = store.getState();
// Written at once, so that files without any saved records can only mean the records were lost.
saveState(storage, saved);
clearTemporaryCopies();
clearScans();
if (!recordsWereLost(storage)) sweepOrphans(saved.vault.documents);

/** Scanned pages and the progress of sync change often and are never written. */
const recordsChanged = (a: RootState, b: RootState) =>
  a.vault !== b.vault || a.settings !== b.settings || a.sync !== b.sync;

/** Files can go when their records do, or later, when a deletion can no longer be undone. */
const needsSaving = (a: RootState, b: RootState) => recordsChanged(a, b) || a.undo !== b.undo;

function save() {
  const state = store.getState();
  if (!needsSaving(state, saved)) return;
  if (recordsChanged(state, saved)) saveState(storage, state);

  // Files go only after their records, so a record can never outlive its file.
  const kept = new Set(documentsToKeep(state).map((d) => d.id));
  documentsToKeep(saved).filter((d) => !kept.has(d.id)).forEach(removeDocumentFiles);
  saved = state;
}

/**
 * Leaves no record, file or copy behind on this phone, including any set aside as unreadable.
 * With `everywhere`, it stays noted what the next sync has to delete in the cloud.
 */
export function deleteVault(everywhere: boolean) {
  store.dispatch(vaultCleared());
  if (everywhere) {
    const at = Date.now();
    const { vault, sync } = store.getState();
    // The starter folders are new again, whatever other phones made of them.
    const versions = vault.folders.map(({ id }) => {
      const key = folderKey(id);
      return [key, { stamp: newStamp(at, sync.versions[key]?.stamp) }];
    });
    store.dispatch(everythingErased({ at, versions: Object.fromEntries(versions) }));
  } else {
    store.dispatch(syncForgotten());
  }
  storage.clearAll();
  saved = store.getState();
  saveState(storage, saved);
  sweepOrphans([]);
  clearCopies();
}

/** Calls back with the papers that were added on this phone. Returns a way to stop. */
export const onPapersAdded = (callback: (ids: string[]) => void) =>
  persistence.startListening({
    actionCreator: documentsAdded,
    effect: ({ payload }) => callback(payload.map(({ id }) => id)),
  });

/** Calls back once things have been quiet for `quiet` milliseconds. Returns a way to stop. */
export const onItemsChanged = (quiet: number, callback: () => void) =>
  persistence.startListening({
    actionCreator: itemsChanged,
    effect: async (_, { cancelActiveListeners, delay }) => {
      cancelActiveListeners();
      await delay(quiet);
      callback();
    },
  });

/** As `onItemsChanged`, but also for what came from other phones. */
export const onVaultChanged = (quiet: number, callback: () => void) =>
  persistence.startListening({
    predicate: (_, current, previous) => current.vault !== previous.vault,
    effect: async (_, { cancelActiveListeners, delay }) => {
      cancelActiveListeners();
      await delay(quiet);
      callback();
    },
  });

persistence.startListening({
  predicate: (_, current, previous) => needsSaving(current, previous),
  effect: async (_, { cancelActiveListeners, delay }) => {
    cancelActiveListeners();
    await delay(SAVE_DELAY);
    save();
  },
});

// The system can end the app without warning once it leaves the foreground.
AppState.addEventListener('change', (status) => {
  if (status !== 'active') save();
});

export type { RootState };
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<typeof store>();
