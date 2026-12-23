import { Directory, File, Paths } from 'expo-file-system';
import PdfPages from 'pdf-pages';
import { Image } from 'react-native';

import type { VaultDocument } from '@/store/types';

import type { ImportDeps } from './import-documents';
import { orphanedFiles } from './orphans';

/** Sharp at full screen width on every phone, and small enough to keep one per document. */
const FIRST_PAGE_WIDTH = 1200;

const folders = ['files', 'pages'];
for (const name of folders) {
  new Directory(Paths.document, name).create({ intermediates: true, idempotent: true });
}

const vaultFile = (path: string) => new File(Paths.document, path);

export const fileUri = (path: string) => vaultFile(path).uri;
export const fileExists = (path: string) => vaultFile(path).exists;

export const importDeps: ImportDeps = {
  createId: () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  now: Date.now,
  async store(uri, path) {
    const target = vaultFile(path);
    // The picker already made a cached copy, so moving it avoids storing the bytes twice.
    await new File(uri).move(target);
    return vaultFile(path).size;
  },
  discard: remove,
  async readFirstPage(path, id, mimeType) {
    const uri = fileUri(path);
    if (mimeType !== 'application/pdf') {
      const { width, height } = await Image.getSize(uri);
      return { page: path, pageCount: 1, pageRatio: width / height };
    }
    const page = `pages/${id}.jpg`;
    const size = await PdfPages.renderPage(uri, 0, FIRST_PAGE_WIDTH, fileUri(page));
    const pageCount = await PdfPages.getPageCount(uri);
    return { page, pageCount, pageRatio: size.width / size.height };
  },
};

/** Where the pages of an open document are drawn. The system may clear it at any time. */
export const pageCache = (id: string) => new Directory(Paths.cache, 'pages', id);

export function removeDocumentFiles({ id, file, page }: VaultDocument) {
  remove(file);
  if (page && page !== file) remove(page);
  const drawn = pageCache(id);
  if (drawn.exists) drawn.delete();
}

/** Removes copies made for previews, sharing and drawn pages. */
export function clearCopies() {
  for (const name of ['pages', 'previews', 'share', 'DocumentPicker']) {
    const copies = new Directory(Paths.cache, name);
    if (copies.exists) copies.delete();
  }
}

export function sweepOrphans(documents: VaultDocument[]) {
  const onDisk = folders.flatMap((name) =>
    new Directory(Paths.document, name).list().map((entry) => `${name}/${entry.name}`)
  );
  orphanedFiles(onDisk, documents).forEach(remove);
}

function remove(path: string) {
  try {
    const file = vaultFile(path);
    if (file.exists) file.delete();
  } catch {
    // A file that cannot be removed now is swept up at the next launch.
  }
}
