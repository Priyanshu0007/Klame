import type { Folder, VaultDocument } from '@/store/types';
import type { VaultState } from '@/store/vault-slice';

import type { DocumentRecord, FolderRecord } from './records';
import { folderKey, isNewer, newStamp, versionOf, type Versions } from './versions';

export type Incoming = { key: string; stamp: string } & (
  | { deleted: true }
  | { folder: FolderRecord }
  | { document: DocumentRecord; page: string | null }
);

/** Older than anything a person did. Not 0, which is for starter folders, as those are never sent. */
const OLDEST = 1;

/**
 * Takes in what other phones changed. Compares with the vault as it is now, not as it was when the
 * sync began, so a change made here in the meantime is kept.
 */
export function mergeItems(
  vault: VaultState,
  versions: Versions,
  incoming: Incoming[],
  now: number
): VaultState & { versions: Versions } {
  const folders = new Map(vault.folders.map((f) => [f.id, f]));
  const documents = new Map(vault.documents.map((d) => [d.id, d]));
  const merged = { ...versions };
  /** For papers whose folder is gone. */
  const remembered = new Map<string, Folder>(folders);

  for (const item of incoming) {
    const current = versionOf(vault, versions, item.key);
    if (!isNewer(item.stamp, current?.stamp)) continue;
    const id = item.key.slice(item.key.indexOf('.') + 1);

    if ('deleted' in item) {
      if (!current) continue;
      (item.key === folderKey(id) ? folders : documents).delete(id);
      merged[item.key] = { stamp: item.stamp, deleted: true };
      continue;
    }
    if ('folder' in item) {
      folders.set(id, { ...folders.get(id), ...item.folder });
    } else {
      const { folder, ...paper } = item.document;
      documents.set(id, withOwnParts(paper, item.page, documents.get(id)));
      if (folder && !remembered.has(folder.id)) remembered.set(folder.id, folder);
    }
    merged[item.key] = { stamp: item.stamp };
  }

  // Someone put a paper in a folder that someone else deleted. The paper matters more.
  for (const { folderId, addedAt } of documents.values()) {
    if (folders.has(folderId)) continue;
    const key = folderKey(folderId);
    const unknown: Folder = { id: folderId, name: 'Papers', color: 'stone', createdAt: addedAt };
    folders.set(folderId, remembered.get(folderId) ?? unknown);
    // A folder that never arrived here may just not have been read yet. This must not replace it.
    merged[key] = { stamp: merged[key] ? newStamp(now, merged[key].stamp) : newStamp(OLDEST) };
  }

  return {
    folders: [...folders.values()].sort((a, b) => a.createdAt - b.createdAt),
    documents: [...documents.values()].sort((a, b) => a.addedAt - b.addedAt),
    versions: merged,
  };
}

/** When it was opened, and the picture of its first page, are this phone's own. */
const withOwnParts = (
  { details, ...paper }: Omit<DocumentRecord, 'folder'>,
  page: string | null,
  known: VaultDocument | undefined
): VaultDocument => ({
  ...paper,
  page: known?.page ?? page,
  openedAt: known?.openedAt ?? null,
  // A phone with an older Klame knows of no details. That is no reason to lose them here.
  details: details === undefined ? known?.details : (details ?? undefined),
});
