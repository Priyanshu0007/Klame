import { File } from 'expo-file-system';
import PdfPages from 'pdf-pages';
import { useEffect, useState } from 'react';

import { fileUri, pageCache } from '@/files/vault-files';
import type { VaultDocument } from '@/store/types';

const SCREEN_WIDTH = 1200;
const ZOOMED_WIDTH = 2600;

const drawnFile = (id: string, index: number, width: number) =>
  new File(pageCache(id), `${index}-${width}.jpg`);

/**
 * The image of one page, or null until it is ready. The first is stored with the document; others
 * are drawn when needed and cached.
 */
export function usePageUri(document: VaultDocument, index: number) {
  const stored = index === 0;
  const drawn = useDrawnPage(document, index, SCREEN_WIDTH, !stored);
  return stored ? document.page && fileUri(document.page) : drawn;
}

/** A larger drawing of a PDF page, for zooming in. Null until it is ready. */
export const useSharpPageUri = (document: VaultDocument, index: number, enabled: boolean) =>
  useDrawnPage(document, index, ZOOMED_WIDTH, enabled);

function useDrawnPage(document: VaultDocument, index: number, width: number, enabled: boolean) {
  const { id, file, mimeType } = document;
  const canDraw = enabled && mimeType === 'application/pdf' && document.page !== null;
  // A page that was drawn before is there in the first frame, for the shared transition to move.
  const [uri, setUri] = useState(() => {
    if (!canDraw) return null;
    const drawn = drawnFile(id, index, width);
    return drawn.exists ? drawn.uri : null;
  });

  useEffect(() => {
    if (!canDraw || uri) return;
    let current = true;
    drawPage(id, file, index, width)
      .then((drawn) => {
        if (current) setUri(drawn);
      })
      // The page keeps its smaller image, or stays blank paper.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [canDraw, file, id, index, uri, width]);

  return uri;
}

async function drawPage(id: string, file: string, index: number, width: number) {
  pageCache(id).create({ intermediates: true, idempotent: true });
  const target = drawnFile(id, index, width);
  if (!target.exists) await PdfPages.renderPage(fileUri(file), index, width, target.uri);
  return target.uri;
}
