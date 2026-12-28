import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Versions } from '@/sync/versions';

import { vaultSynced } from './vault-slice';

export type SyncState = {
  on: boolean;
  /** Whose cloud the papers go to. */
  account: string | null;
  /** Noted while sync is off too, so that turning it on later knows which change came last. */
  versions: Versions;
  /** Everything in the cloud from before this time is still to be deleted. 0 when there is nothing to do. */
  erasedAt: number;
  /** When a sync last got everything done. Null until then. */
  syncedAt: number | null;
};

export const noSync: SyncState = {
  on: false,
  account: null,
  versions: {},
  erasedAt: 0,
  syncedAt: null,
};

const syncSlice = createSlice({
  name: 'sync',
  initialState: noSync,
  reducers: {
    syncTurnedOn(state, { payload }: PayloadAction<string>) {
      state.on = true;
      state.account = payload;
    },
    /** Versions stay, so that turning it on again picks up where it stopped. */
    syncTurnedOff: (state) => ({ ...noSync, versions: state.versions }),
    itemsChanged(state, { payload }: PayloadAction<Versions>) {
      Object.assign(state.versions, payload);
    },
    everythingErased(state, { payload }: PayloadAction<{ at: number; versions: Versions }>) {
      state.erasedAt = payload.at;
      Object.assign(state.versions, payload.versions);
    },
    /** With `erasedAt` as it was when this sync began: what was erased since then is not done yet. */
    syncFinished(state, { payload }: PayloadAction<{ erasedAt: number; at: number }>) {
      if (state.erasedAt === payload.erasedAt) state.erasedAt = 0;
      state.syncedAt = payload.at;
    },
    syncForgotten: () => noSync,
  },
  extraReducers: (builder) =>
    builder.addCase(vaultSynced, (state, { payload }) => {
      state.versions = payload.versions;
    }),
});

export const {
  syncTurnedOn,
  syncTurnedOff,
  itemsChanged,
  everythingErased,
  syncFinished,
  syncForgotten,
} = syncSlice.actions;
export const syncReducer = syncSlice.reducer;
