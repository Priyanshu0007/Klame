import { Directory, File, Paths } from 'expo-file-system';
import { Image as CachedImage } from 'expo-image';
import PdfPages from 'pdf-pages';
import { Image, Platform } from 'react-native';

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
/** Whether the whole file is there, not just some of it. */
export const hasFile = (path: string, size: number) => vaultFile(path).exists && vaultFile(path).size === size;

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
  clearCache(`pages/${id}`);
}

/** Removes every copy: drawn pages, and those made for picking, previews and sharing. */
export function clearCopies() {
  clearTemporaryCopies();
  clearScans();
  clearCache('pages');
  void CachedImage.clearMemoryCache();
}

/**
 * Where pictures from the camera wait until they are saved. Not in the cache: Android empties that
 * when the phone is full, which is just when a save fails and the pages are needed again.
 */
export const scanFolder = new Directory(Paths.document, 'scan');

/** Kept apart from the other copies, because those are also removed after a save that failed. */
export function clearScans() {
  attempt(() => {
    if (scanFolder.exists) scanFolder.delete();
  });
  // The camera writes a picture to its own place first. One is left there when the app is stopped
  // in the middle of taking it.
  attempt(() => {
    const [place, name] =
      Platform.OS === 'ios'
        ? [new Directory(Paths.document.parentDirectory, 'tmp'), /^[0-9A-F-]{36}\.jpe?g$/i]
        : [new Directory(Paths.cache), /^VisionCamera_\d+\.jpe?g$/];
    if (!place.exists) return;
    for (const entry of place.list()) {
      if (entry instanceof File && name.test(entry.name)) entry.delete();
    }
  });
}

/** Where papers from the cloud wait until they are whole. */
export const syncFolder = new Directory(Paths.cache, 'sync');

/** Removes copies made for picking, previews, sharing and syncing. */
export function clearTemporaryCopies() {
  ['previews', 'share', 'sync', 'DocumentPicker'].forEach(clearCache);
  if (Platform.OS !== 'ios') return;
  // iOS keeps its own copy of every picked file in `tmp/<app id>-Inbox`.
  attempt(() => {
    const temporary = new Directory(Paths.document.parentDirectory, 'tmp');
    if (!temporary.exists) return;
    for (const entry of temporary.list()) {
      if (entry instanceof Directory && entry.name.endsWith('-Inbox')) entry.delete();
    }
  });
}

function clearCache(name: string) {
  attempt(() => {
    const copies = new Directory(Paths.cache, name);
    if (copies.exists) copies.delete();
  });
}

const storedFiles = () =>
  folders.flatMap((name) =>
    new Directory(Paths.document, name).list().map((entry) => `${name}/${entry.name}`)
  );

export const hasStoredFiles = () => storedFiles().length > 0;

/** Removes stored files that no document uses, such as those an interrupted import left behind. */
export function sweepOrphans(documents: VaultDocument[]) {
  attempt(() => orphanedFiles(storedFiles(), documents).forEach(remove));
}

function remove(path: string) {
  attempt(() => {
    const file = vaultFile(path);
    if (file.exists) file.delete();
  });
}

/** Cleaning up must never stop the app. What cannot be removed now is tried again at next launch. */
function attempt(cleanUp: () => void) {
  try {
    cleanUp();
  } catch {
    // Tried again at next launch.
  }
}
