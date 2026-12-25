import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type SyncProblem =
  | 'offline'
  | 'cloudFull'
  | 'phoneFull'
  | 'signIn'
  | 'accountChanged'
  /** The developer has not told Google about this app. The README says how. */
  | 'notSetUp'
  | 'other';

export type SyncStatus =
  | { kind: 'idle' }
  /** `total` is 0 until it is known what there is to do. */
  | { kind: 'syncing'; done: number; total: number }
  /** iOS has the files and sends them to iCloud by itself. */
  | { kind: 'sending'; waiting: number }
  | { kind: 'incomplete'; failed: number }
  | { kind: 'problem'; problem: SyncProblem };

/** Kept in memory only: after a restart it is found out again. */
const syncStatusSlice = createSlice({
  name: 'syncStatus',
  initialState: { kind: 'idle' } as SyncStatus,
  reducers: {
    syncStatusChanged: (_, { payload }: PayloadAction<SyncStatus>) => payload,
  },
});

export const { syncStatusChanged } = syncStatusSlice.actions;
export const syncStatusReducer = syncStatusSlice.reducer;
