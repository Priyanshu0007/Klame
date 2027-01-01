import { readSavedDetails } from '@/details/saved-details';
import type { PaperDetails } from '@/details/types';
import type { Folder, FolderColor, VaultDocument } from '@/store/types';
import type { VaultState } from '@/store/vault-slice';

import { documentKey, folderKey } from './versions';

export type FolderRecord = Pick<Folder, 'id' | 'name' | 'color' | 'createdAt'>;
/** Carries its folder too, so that a paper can always be put back where it was. */
export type DocumentRecord = Omit<VaultDocument, 'page' | 'openedAt' | 'details'> & {
  folder: FolderRecord | null;
  /** Null when the paper was not read yet. Missing when the other phone cannot tell. */
  details?: PaperDetails | null;
};

const colors: Record<FolderColor, true> = {
  gold: true,
  fern: true,
  tomato: true,
  sky: true,
  lilac: true,
  stone: true,
};

export function writeRecord({ folders, documents }: VaultState, key: string) {
  const folder = folders.find((f) => folderKey(f.id) === key);
  if (folder) return JSON.stringify(folderRecord(folder));

  const document = documents.find((d) => documentKey(d.id) === key);
  if (!document) throw new Error(`Nothing to write for ${key}`);
  const { page, openedAt, details = null, ...rest } = document;
  const home = folders.find((f) => f.id === document.folderId);
  return JSON.stringify({ ...rest, details, folder: home ? folderRecord(home) : null });
}

const folderRecord = ({ id, name, color, createdAt }: Folder): FolderRecord => ({
  id,
  name,
  color,
  createdAt,
});

/** Throws when it is not a whole folder: the file may be damaged, or from a later version of the app. */
export function readFolder(text: string, id: string): FolderRecord {
  const value: unknown = JSON.parse(text);
  if (!isFolder(value) || value.id !== id) throw new Error(`Unreadable folder ${id}`);
  return folderRecord(value);
}

/** Throws when it is not a whole paper, or when it asks to be stored in the place of something else. */
export function readDocument(text: string, id: string): DocumentRecord {
  const value: unknown = JSON.parse(text);
  if (!isDocument(value) || value.id !== id || !new RegExp(`^files/${id}\\.\\w+$`).test(value.file)) {
    throw new Error(`Unreadable paper ${id}`);
  }
  const { folderId, name, file, pageCount, pageRatio, mimeType, size, addedAt, folder, details } = value;
  return {
    id,
    folderId,
    name,
    file,
    pageCount,
    pageRatio,
    mimeType,
    size,
    addedAt,
    details: readSavedDetails(details),
    folder: isFolder(folder) && folder.id === folderId ? folderRecord(folder) : null,
  };
}

function isFolder(value: unknown): value is Folder {
  if (!isObject(value)) return false;
  const { id, name, color, createdAt } = value;
  const isColor = typeof color === 'string' && Object.hasOwn(colors, color);
  return isText(id) && isText(name) && isColor && isCount(createdAt);
}

function isDocument(value: unknown): value is DocumentRecord {
  if (!isObject(value)) return false;
  const { id, folderId, name, file, mimeType, pageCount, pageRatio, size, addedAt } = value;
  return (
    [id, folderId, name, file, mimeType].every(isText) &&
    [pageCount, size, addedAt].every(isCount) &&
    typeof pageRatio === 'number' &&
    pageRatio > 0
  );
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isText = (value: unknown) => typeof value === 'string' && value !== '';
const isCount = (value: unknown) => typeof value === 'number' && value >= 0;
