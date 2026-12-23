import { File } from 'expo-file-system';
import PdfPages from 'pdf-pages';
import { useEffect, useState } from 'react';

import { fileUri, pageCache } from '@/files/vault-files';
import type { VaultDocument } from '@/store/types';

const SCREEN_WIDTH = 1200;
const ZOOMED_WIDTH = 2600;

/**
 * The image of one page. The first is stored with the document; others are drawn when needed and
 * cached. `sharp` asks for a larger drawing, shown once ready in place of the normal one.
 */
export function usePageUri(document: VaultDocument, index: number, sharp: boolean) {
  const first = document.page && fileUri(document.page);
  const isPdf = document.mimeType === 'application/pdf';
  const [uri, setUri] = useState(index === 0 ? first : null);

  useEffect(() => {
    if (!isPdf || document.page === null || (index === 0 && !sharp)) return;
    let current = true;
    drawPage(document, index, sharp ? ZOOMED_WIDTH : SCREEN_WIDTH)
      .then((drawn) => {
        if (current) setUri(drawn);
      })
      // The page keeps its previous image, or stays blank paper.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [document, index, isPdf, sharp]);

  return uri;
}

async function drawPage({ id, file }: VaultDocument, index: number, width: number) {
  const folder = pageCache(id);
  folder.create({ intermediates: true, idempotent: true });
  const target = new File(folder, `${index}-${width}.jpg`);
  if (!target.exists) await PdfPages.renderPage(fileUri(file), index, width, target.uri);
  return target.uri;
}
