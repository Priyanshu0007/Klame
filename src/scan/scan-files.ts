import { File, FileMode } from 'expo-file-system';
import { pageScanner } from 'page-scanner';

import { clearScans, importDeps, scanFolder } from '@/files/vault-files';
import type { ScanPage } from '@/store/scan-slice';

import { insidePicture, trimmed, wholePicture } from './corners';
import { writePdf } from './pdf';
import type { Flatten } from './remake-page';
import type { SaveDeps } from './save-scan';
import { createWork } from './work';

/** The long side in pixels. A4 at 200 dots per inch, which reads well when zoomed in and prints well. */
const PAGE_SIZE = 2400;
const PHOTO_SIZE = 4096;

function newFile(extension: string) {
  scanFolder.create({ intermediates: true, idempotent: true });
  return new File(scanFolder, `${importDeps.createId()}.${extension}`);
}

/** Pictures that are being taken or straightened, and are not in the scan yet. */
export const newPages = createWork();
/** Pages in the scan whose picture is being made again. */
const changes = createWork();

/** A save waits for this, so it leaves no page out and never writes a picture that is about to change. */
export async function allMade() {
  await newPages.settled();
  await changes.settled();
}

/** Moves a picture out of the cache, where the camera puts it. */
export async function keepPhoto(path: string) {
  const kept = newFile('jpg');
  await new File(`file://${path}`).move(kept);
  return kept.uri;
}

/** Removes the pictures of a page that came too late for its scan. */
export function dropPage({ photo, flat }: ScanPage) {
  for (const picture of new Set([photo, flat])) {
    const file = new File(picture);
    if (file.exists) file.delete();
  }
}

export async function findPage(photo: string) {
  const corners = await pageScanner.findPage(photo);
  return corners && insidePicture(corners);
}

export const flatten: Flatten = (page) => changes.track(makeFlat(page));

async function makeFlat({ kind, photo, photoRatio, corners, turns, look }: ScanPage) {
  // An untouched photo is kept as the camera wrote it.
  if (kind === 'photo' && turns % 4 === 0) return { flat: photo, ratio: photoRatio };
  const flat = newFile('jpg').uri;
  const size =
    kind === 'photo'
      ? await pageScanner.flatten(photo, wholePicture, turns, 'original', PHOTO_SIZE, flat)
      : await pageScanner.flatten(photo, trimmed(corners), turns, look, PAGE_SIZE, flat);
  return { flat, ratio: size.width / size.height };
}

/** A small version of a page in another look, to choose by. */
export async function previewLook(page: ScanPage, look: ScanPage['look'], size: number) {
  const preview = newFile('jpg').uri;
  await pageScanner.flatten(page.photo, trimmed(page.corners), page.turns, look, size, preview);
  return preview;
}

export const saveDeps: SaveDeps = {
  ...importDeps,
  async makePdf(pictures) {
    const pdf = newFile('pdf');
    pdf.create();
    const handle = pdf.open(FileMode.WriteOnly);
    try {
      await writePdf(
        pictures.map((picture) => () => new File(picture).bytes()),
        (bytes) => handle.writeBytes(bytes)
      );
    } finally {
      handle.close();
    }
    return pdf.uri;
  },
  async copy(picture) {
    const copy = newFile('jpg');
    await new File(picture).copy(copy);
    return copy.uri;
  },
};

export { clearScans };
