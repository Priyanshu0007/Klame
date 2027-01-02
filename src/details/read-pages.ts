import { File } from 'expo-file-system';
import PdfPages from 'pdf-pages';
import TextReader, { type TextLine } from 'text-reader';

import { fileUri, pageCache } from '@/files/vault-files';
import type { VaultDocument } from '@/store/types';

/** What matters is on the first pages. The rest is often conditions. */
const MOST_PAGES = 5;
/** Small print on a full page is still clear at this width. */
const PAGE_WIDTH = 2600;

/** The text on the first pages of a paper. Rejects when the paper cannot be opened. */
export async function readPages({ id, file, mimeType, pageCount }: VaultDocument): Promise<TextLine[][]> {
  if (mimeType !== 'application/pdf') return [await TextReader.readLines(fileUri(file))];
  if (pageCount === 0) throw new Error(`Paper ${id} could not be opened when it was added`);

  const pages: TextLine[][] = [];
  for (let index = 0; index < Math.min(pageCount, MOST_PAGES); index += 1) {
    // Beside the pages that are drawn for the screen, so it goes when the paper does.
    pageCache(id).create({ intermediates: true, idempotent: true });
    const page = new File(pageCache(id), `text-${index}.jpg`);
    try {
      await PdfPages.renderPage(fileUri(file), index, PAGE_WIDTH, page.uri);
      pages.push(await TextReader.readLines(page.uri));
    } finally {
      if (page.exists) page.delete();
    }
  }
  return pages;
}
