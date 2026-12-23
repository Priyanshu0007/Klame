import { combineReducers } from '@reduxjs/toolkit';

import { scanReducer } from './scan-slice';
import { settingsReducer } from './settings-slice';
import { vaultReducer } from './vault-slice';

export const rootReducer = combineReducers({
  vault: vaultReducer,
  settings: settingsReducer,
  scan: scanReducer,
});

export type RootState = ReturnType<typeof rootReducer>;
