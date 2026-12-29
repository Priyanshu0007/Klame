import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { SortKey, ThemeChoice } from './types';

export type SettingsState = {
  theme: ThemeChoice;
  defaultSort: SortKey;
  /** The camera takes a page's picture by itself once the page is still. */
  autoCapture: boolean;
  /** Sync goes by itself. Otherwise only when the person asks for it. */
  autoSync: boolean;
};

export const defaultSettings: SettingsState = {
  theme: 'system',
  defaultSort: 'newest',
  autoCapture: true,
  autoSync: true,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState: defaultSettings,
  reducers: {
    themeSet(state, { payload }: PayloadAction<ThemeChoice>) {
      state.theme = payload;
    },
    defaultSortSet(state, { payload }: PayloadAction<SortKey>) {
      state.defaultSort = payload;
    },
    autoCaptureSet(state, { payload }: PayloadAction<boolean>) {
      state.autoCapture = payload;
    },
    autoSyncSet(state, { payload }: PayloadAction<boolean>) {
      state.autoSync = payload;
    },
  },
});

export const { themeSet, defaultSortSet, autoCaptureSet, autoSyncSet } = settingsSlice.actions;
export const settingsReducer = settingsSlice.reducer;
