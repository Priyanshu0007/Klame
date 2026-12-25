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

import { noteChanges } from './note-changes';
import { loadState, recordsWereLost, saveState } from './persistence';
import { rootReducer, type RootState } from './root';
import { vaultCleared } from './vault-slice';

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

function save() {
  const state = store.getState();
  if (!recordsChanged(state, saved)) return;
  saveState(storage, state);

  // Files go only after their records, so a record can never outlive its file.
  const kept = new Set(state.vault.documents.map((d) => d.id));
  saved.vault.documents.filter((d) => !kept.has(d.id)).forEach(removeDocumentFiles);
  saved = state;
}

/** Leaves no record, file or copy behind, including any set aside as unreadable. */
export function deleteEverything() {
  store.dispatch(vaultCleared());
  storage.clearAll();
  saved = store.getState();
  saveState(storage, saved);
  sweepOrphans([]);
  clearCopies();
}

persistence.startListening({
  predicate: (_, current, previous) => recordsChanged(current, previous),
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
