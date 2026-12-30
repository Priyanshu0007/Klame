import { Directory, Paths } from 'expo-file-system';
import PdfPages from 'pdf-pages';

import type { PickedFile } from './import-documents';

/** An image to show for a file that is not in the vault yet, or null when there is none. */
export async function previewPicked(file: PickedFile): Promise<string | null> {
  if (file.mimeType?.startsWith('image/')) return file.uri;
  const previews = new Directory(Paths.cache, 'previews');
  previews.create({ intermediates: true, idempotent: true });
  const key = file.uri.replace(/[^a-z0-9]/gi, '').slice(-60);
  const target = `${previews.uri.replace(/\/$/, '')}/${key}.jpg`;
  try {
    await PdfPages.renderPage(file.uri, 0, 240, target);
    return target;
  } catch {
    return null;
  }
}
