import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Folder, VaultDocument } from './types';
import { folderRestored, vaultCleared } from './vault-slice';

export type RemovedFolder = {
  folder: Folder;
  /** Its place among the other folders. */
  index: number;
  /** The papers that were in it. */
  documents: VaultDocument[];
  /** The folder its papers went to. They were deleted with it when this is missing. */
  movedTo?: string;
};

/** Never written. What was deleted when the app stops stays deleted. */
export type UndoState = { folder: RemovedFolder | null };

const nothing: UndoState = { folder: null };

const undoSlice = createSlice({
  name: 'undo',
  initialState: nothing,
  reducers: {
    undoOffered: (_, { payload }: PayloadAction<RemovedFolder>) => ({ folder: payload }),
    undoEnded: () => nothing,
  },
  extraReducers: (builder) =>
    builder.addCase(folderRestored, () => nothing).addCase(vaultCleared, () => nothing),
});

export const { undoOffered, undoEnded } = undoSlice.actions;
export const undoReducer = undoSlice.reducer;
