import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { AppState } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import { useDispatch, useSelector, useStore } from 'react-redux';

import { removeDocumentFiles, sweepOrphans } from '@/files/vault-files';

import { loadState, saveState } from './persistence';
import { rootReducer, type RootState } from './root';

const SAVE_DELAY = 250;

const storage = createMMKV({ id: 'vault' });
const persistence = createListenerMiddleware<RootState>();

export const store = configureStore({
  reducer: rootReducer,
  preloadedState: loadState(storage),
  middleware: (defaults) => defaults().prepend(persistence.middleware),
});

let saved = store.getState();
sweepOrphans(saved.vault.documents);

function save() {
  const state = store.getState();
  if (state === saved) return;
  saveState(storage, state);

  // Files go only after their records, so a record can never outlive its file.
  const kept = new Set(state.vault.documents.map((d) => d.id));
  saved.vault.documents.filter((d) => !kept.has(d.id)).forEach(removeDocumentFiles);
  saved = state;
}

persistence.startListening({
  predicate: (_, current, previous) => current !== previous,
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
