import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { LineKey, PaperDetails, PaperKind } from '@/details/types';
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
    /** What the user entered or chose stays, even when they did so while the paper was being read. */
    detailsRead(state, { payload }: PayloadAction<{ id: string; details: PaperDetails }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (!document) return;
      const { kind, lines } = payload.details;
      const known = document.details;
      if (known?.kindMine && known.kind !== kind) return;
      document.details = {
        kind,
        ...(known?.kindMine && { kindMine: true }),
        lines: { ...lines, ...linesOfUser(known) },
      };
    },
    /** An empty `value` removes what the line says. */
    lineEdited(state, { payload }: PayloadAction<{ id: string; key: LineKey; value: string }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (!document) return;
      document.details ??= { kind: 'other', lines: {} };
      document.details.lines[payload.key] = { value: payload.value, sure: true, mine: true };
    },
    lineConfirmed(state, { payload }: PayloadAction<{ id: string; key: LineKey }>) {
      const line = state.documents.find((d) => d.id === payload.id)?.details?.lines[payload.key];
      if (line) Object.assign(line, { sure: true, mine: true });
    },
    /** The rest of the lines were found by looking for another kind of paper. */
    kindChosen(state, { payload }: PayloadAction<{ id: string; kind: PaperKind }>) {
      const document = state.documents.find((d) => d.id === payload.id);
      if (!document) return;
      document.details = { kind: payload.kind, kindMine: true, lines: linesOfUser(document.details) };
    },
    vaultCleared: () => initialState,
    /** The vault after taking in what other phones changed. Its versions are kept with the rest of sync. */
    vaultSynced: (_, { payload }: PayloadAction<VaultState & { versions: Versions }>) => ({
      folders: payload.folders,
      documents: payload.documents,
    }),
  },
});

const linesOfUser = (details: PaperDetails | undefined): PaperDetails['lines'] =>
  Object.fromEntries(Object.entries(details?.lines ?? {}).filter(([, line]) => line.mine));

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
  detailsRead,
  lineEdited,
  lineConfirmed,
  kindChosen,
  vaultCleared,
  vaultSynced,
} = vaultSlice.actions;
export const vaultReducer = vaultSlice.reducer;
