import { createSelector } from '@reduxjs/toolkit';

import type { RootState } from './root';
import type { Folder, SortKey, VaultDocument } from './types';

export type FolderSummary = { folder: Folder; count: number; latest: VaultDocument[] };
export type DocumentGroup = { title: string | null; data: VaultDocument[] };

const RECENT_LIMIT = 50;

export const selectFolders = (state: RootState) => state.vault.folders;
export const selectDocuments = (state: RootState) => state.vault.documents;
const selectDefaultSort = (state: RootState) => state.settings.defaultSort;

export const selectFolder = (state: RootState, id: string) =>
  selectFolders(state).find((f) => f.id === id);
export const selectDocument = (state: RootState, id: string) =>
  selectDocuments(state).find((d) => d.id === id);
/** The folder used last, to suggest for new files. */
export const selectLikelyFolder = (state: RootState) =>
  selectFolder(state, selectDocuments(state).at(-1)?.folderId ?? '') ?? selectFolders(state)[0];
export const selectScanPage = (state: RootState, id: string) =>
  state.scan.pages.find((p) => p.id === id);
export const selectFolderSort = (state: RootState, id: string) =>
  selectFolder(state, id)?.sort ?? selectDefaultSort(state);

const names = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const comparators: Record<SortKey, (a: VaultDocument, b: VaultDocument) => number> = {
  newest: (a, b) => b.addedAt - a.addedAt,
  oldest: (a, b) => a.addedAt - b.addedAt,
  name: (a, b) => names.compare(a.name, b.name),
  largest: (a, b) => b.size - a.size,
};

const folderIdArg = (_: RootState, folderId: string) => folderId;

export const selectSortedDocuments = createSelector(
  [selectDocuments, folderIdArg, selectFolderSort],
  (documents, folderId, sort) =>
    documents.filter((d) => d.folderId === folderId).sort(comparators[sort])
);

const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });

export const selectMonthGroups = createSelector(
  [selectSortedDocuments, selectFolderSort],
  (documents, sort): DocumentGroup[] => {
    if (documents.length === 0) return [];
    if (sort === 'name' || sort === 'largest') return [{ title: null, data: documents }];
    return groupBy(documents, (d) => monthFormat.format(d.addedAt));
  }
);

/** A document counts as recent from when it was last opened, or added if never opened. */
const lastUsed = (d: VaultDocument) => d.openedAt ?? d.addedAt;

export const selectRecentGroups = createSelector(
  [selectDocuments, (_: RootState, now: number) => startOfDay(now)],
  (documents, today): DocumentGroup[] => {
    const yesterday = shiftDays(today, -1);
    // Weeks start on Monday.
    const week = shiftDays(today, -((new Date(today).getDay() + 6) % 7));
    const recent = [...documents].sort((a, b) => lastUsed(b) - lastUsed(a)).slice(0, RECENT_LIMIT);
    return groupBy(recent, (d) => {
      const at = lastUsed(d);
      if (at >= today) return 'Today';
      if (at >= yesterday) return 'Yesterday';
      return at >= week ? 'This week' : 'Earlier';
    });
  }
);

export const selectSearch = createSelector(
  [selectDocuments, selectFolders, (_: RootState, query: string) => query],
  (documents, folders, query) => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const folderNames = new Map(folders.map((f) => [f.id, fold(f.name)]));
    return documents
      .filter((d) => {
        const { title, author, from, number } = d.details?.lines ?? {};
        const read = [title, author, from, number].map((line) => line && fold(line.value));
        const text = [fold(d.name), folderNames.get(d.folderId), ...read].join(' ');
        return words.every((word) => text.includes(word));
      })
      .sort(comparators.newest);
  }
);

export const selectFolderSummaries = createSelector(
  [selectFolders, selectDocuments],
  (folders, documents): FolderSummary[] =>
    folders.map((folder) => {
      const inside = documents.filter((d) => d.folderId === folder.id).sort(comparators.newest);
      return { folder, count: inside.length, latest: inside.slice(0, 2) };
    })
);

export const selectStorageUsed = createSelector(
  [selectFolders, selectDocuments],
  (folders, documents) => {
    const perFolder = folders
      .map((folder) => ({
        folder,
        size: documents.reduce((sum, d) => (d.folderId === folder.id ? sum + d.size : sum), 0),
      }))
      .filter((entry) => entry.size > 0)
      .sort((a, b) => b.size - a.size);
    return { total: perFolder.reduce((sum, entry) => sum + entry.size, 0), folders: perFolder };
  }
);

/** Lower case without accents, so "resume" finds "Résumé". */
function fold(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function startOfDay(time: number) {
  return new Date(time).setHours(0, 0, 0, 0);
}

/** Moves by calendar days, so days that are 23 or 25 hours long still land on midnight. */
function shiftDays(midnight: number, days: number) {
  const date = new Date(midnight);
  return date.setDate(date.getDate() + days);
}

/** Groups neighbours that share a title and keeps their order. */
function groupBy(documents: VaultDocument[], titleOf: (d: VaultDocument) => string) {
  const groups: { title: string; data: VaultDocument[] }[] = [];
  for (const document of documents) {
    const title = titleOf(document);
    const last = groups.at(-1);
    if (last?.title === title) last.data.push(document);
    else groups.push({ title, data: [document] });
  }
  return groups;
}
