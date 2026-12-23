import type { VaultDocument } from '@/store/types';

type StoredPaths = Pick<VaultDocument, 'file' | 'page'>;

/** Stored files that no document refers to, left behind when the app stops mid-import. */
export function orphanedFiles(onDisk: string[], documents: StoredPaths[]) {
  const known = new Set(documents.flatMap((d) => [d.file, d.page]));
  return onDisk.filter((path) => !known.has(path));
}
