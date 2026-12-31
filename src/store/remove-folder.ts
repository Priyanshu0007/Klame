import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

import type { RootState } from './root';
import type { VaultDocument } from './types';
import { undoOffered } from './undo-slice';
import { folderRemoved } from './vault-slice';

/** Deletes a folder in a way that can be undone for a moment. `moveTo` keeps its papers. */
export const removeFolder =
  (id: string, moveTo?: string): ThunkAction<void, RootState, unknown, UnknownAction> =>
  (dispatch, getState) => {
    const { folders, documents } = getState().vault;
    const index = folders.findIndex((f) => f.id === id);
    // Another phone deleted it first.
    if (index < 0) return;
    // Offered first, so there is no moment in which nothing needs the files of its papers.
    dispatch(
      undoOffered({
        folder: folders[index],
        index,
        documents: documents.filter((d) => d.folderId === id),
        movedTo: moveTo,
      })
    );
    dispatch(folderRemoved({ id, moveTo }));
  };

/** The papers whose files have to stay on the phone: those in the vault, and those an undo brings back. */
export const documentsToKeep = ({ vault, undo }: Pick<RootState, 'vault' | 'undo'>): VaultDocument[] =>
  undo.folder && !undo.folder.movedTo
    ? [...vault.documents, ...undo.folder.documents]
    : vault.documents;
