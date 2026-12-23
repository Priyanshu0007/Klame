import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { SortKey, ThemeChoice } from './types';

export type SettingsState = { theme: ThemeChoice; defaultSort: SortKey };

export const defaultSettings: SettingsState = { theme: 'system', defaultSort: 'newest' };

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
  },
});

export const { themeSet, defaultSortSet } = settingsSlice.actions;
export const settingsReducer = settingsSlice.reducer;
