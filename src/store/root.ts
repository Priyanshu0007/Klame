import { combineReducers } from '@reduxjs/toolkit';

import { settingsReducer } from './settings-slice';
import { vaultReducer } from './vault-slice';

export const rootReducer = combineReducers({ vault: vaultReducer, settings: settingsReducer });

export type RootState = ReturnType<typeof rootReducer>;
