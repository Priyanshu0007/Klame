import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Versions } from '@/sync/versions';

import type { Folder, FolderColor, SortKey, VaultDocument } from './types';
import type { RemovedFolder } from './undo-slice';

export type VaultState = { folders: Folder[]; documents: VaultDocument[] };

const seeds: Folder[] = [
  { id: 'invoices', name: 'Invoices', color: 'gold', createdAt: 0 },
  { id: 'insurance', name: 'Insurance', color: 'fern', createdAt: 0 },
  { id: 'receipts', name: 'Receipts', color: 'tomato', createdAt: 0 },
  { id: 'warranties', name: 'Warranties', color: 'sky', createdAt: 0 },
];

const initialState: VaultState = { folders: seeds, documents: [] };

const vaultSlice = createSlice({
  name: 'vault',
  initialState,
  reducers: {
    folderAdded(state, { payload }: PayloadAction<Folder>) {
      state.folders.push(payload);
    },
    folderEdited(state, { payload }: PayloadAction<{ id: string; name: string; color: FolderColor }>) {
      const folder = state.folders.find((f) => f.id === payload.id);
      if (folder) Object.assign(folder, payload);
    },
    folderSortSet(state, { payload }: PayloadAction<{ id: string; sort: SortKey }>) {
      const folder = state.folders.find((f) => f.id === payload.id);
      if (folder) folder.sort = payload.sort;
    },
    /** Moves the folder's documents to `moveTo`, or removes them when it is missing. */
    folderRemoved(state, { payload }: PayloadAction<{ id: string; moveTo?: string }>) {
      const { id, moveTo } = payload;
      state.folders = state.folders.filter((f) => f.id !== id);
      if (moveTo) {
        for (const document of state.documents) {
          if (document.folderId === id) document.folderId = moveTo;
        }
      } else {
        state.documents = state.documents.filter((d) => d.folderId !== id);
      }
    },
    /** Undoes `folderRemoved`, but nothing that was done to the folder or its papers since. */
    folderRestored(state, { payload }: PayloadAction<RemovedFolder>) {
      const { folder, index, documents, movedTo } = payload;
      if (!state.folders.some((f) => f.id === folder.id)) state.folders.splice(index, 0, folder);
      for (const document of documents) {
        const known = state.documents.find((d) => d.id === document.id);
        if (known) {
          if (known.folderId === movedTo) known.folderId = folder.id;
        } else if (!movedTo) {
          state.documents.push(document);
        }
      }
      state.documents.sort((a, b) => a.addedAt - b.addedAt);
    },
    documentsAdded(state, { payload }: PayloadAction<VaultDocument[]>) {
      state.documents.push(...payload);
    },
    documentRenamed(state, { payload }: PayloadAction<{ id: string; name: string }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (document) document.name = payload.name;
    },
    documentMoved(state, { payload }: PayloadAction<{ id: string; folderId: string }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (document) document.folderId = payload.folderId;
    },
    documentOpened(state, { payload }: PayloadAction<{ id: string; at: number }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (document) document.openedAt = payload.at;
    },
    documentRemoved(state, { payload }: PayloadAction<string>) {
      state.documents = state.documents.filter((d) => d.id !== payload);
    },
    vaultCleared: () => initialState,
    /** The vault after taking in what other phones changed. Its versions are kept with the rest of sync. */
    vaultSynced: (_, { payload }: PayloadAction<VaultState & { versions: Versions }>) => ({
      folders: payload.folders,
      documents: payload.documents,
    }),
  },
});

export const {
  folderAdded,
  folderEdited,
  folderSortSet,
  folderRemoved,
  folderRestored,
  documentsAdded,
  documentRenamed,
  documentMoved,
  documentOpened,
  documentRemoved,
  vaultCleared,
  vaultSynced,
} = vaultSlice.actions;
export const vaultReducer = vaultSlice.reducer;
