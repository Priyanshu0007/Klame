import { importDocuments, type ImportDeps } from '@/files/import-documents';
import type { ScanPage } from '@/store/scan-slice';
import type { VaultDocument } from '@/store/types';
import { formatFullDate } from '@/utils/format';

export type SaveDeps = ImportDeps & {
  /** Makes one PDF of these pictures and returns where it is. */
  makePdf(pictures: string[]): Promise<string>;
  copy(picture: string): Promise<string>;
};

type Wanted = { ids: string[]; extension: string; mimeType: string; make: () => Promise<string> };

/**
 * Pages become one PDF and each photo its own file. Works on copies, so whatever could not be
 * saved is still there to try again.
 */
export async function saveScan(
  pages: ScanPage[],
  name: string,
  folderId: string,
  existingNames: string[],
  deps: SaveDeps
): Promise<{ added: VaultDocument[]; unsaved: string[] }> {
  const papers = pages.filter((page) => page.kind === 'page');
  const wanted: Wanted[] = pages
    .filter((page) => page.kind === 'photo')
    .map((photo) => ({
      ids: [photo.id],
      extension: 'jpg',
      mimeType: 'image/jpeg',
      make: () => deps.copy(photo.flat),
    }));
  if (papers.length > 0) {
    wanted.unshift({
      ids: papers.map((page) => page.id),
      extension: 'pdf',
      mimeType: 'application/pdf',
      make: () => deps.makePdf(papers.map((page) => page.flat)),
    });
  }

  const added: VaultDocument[] = [];
  const unsaved: string[] = [];
  for (const { ids, extension, mimeType, make } of wanted) {
    try {
      const file = { uri: await make(), name: `${name}.${extension}`, mimeType };
      const names = [...existingNames, ...added.map((document) => document.name)];
      const result = await importDocuments([file], folderId, names, deps);
      if (result.failed.length > 0) unsaved.push(...ids);
      added.push(...result.added);
    } catch {
      unsaved.push(...ids);
    }
  }
  return { added, unsaved };
}

export function defaultScanName(pages: ScanPage[], now = Date.now()) {
  const onlyPhotos = pages.every((page) => page.kind === 'photo');
  return `${onlyPhotos ? 'Photo' : 'Scan'} ${formatFullDate(now)}`;
}
