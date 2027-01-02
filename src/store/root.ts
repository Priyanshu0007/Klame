import { combineReducers } from '@reduxjs/toolkit';

import { readingReducer } from './reading-slice';
import { scanReducer } from './scan-slice';
import { settingsReducer } from './settings-slice';
import { syncReducer } from './sync-slice';
import { syncStatusReducer } from './sync-status-slice';
import { undoReducer } from './undo-slice';
import { vaultReducer } from './vault-slice';

export const rootReducer = combineReducers({
  vault: vaultReducer,
  settings: settingsReducer,
  scan: scanReducer,
  sync: syncReducer,
  syncStatus: syncStatusReducer,
  undo: undoReducer,
  reading: readingReducer,
});

export type RootState = ReturnType<typeof rootReducer>;
