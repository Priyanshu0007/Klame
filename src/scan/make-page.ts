import { Image } from 'react-native';

import { importDeps } from '@/files/vault-files';
import type { ScanPage } from '@/store/scan-slice';

import { wholePicture } from './corners';
import { findPage, flatten, keepPhoto } from './scan-files';

/** Turns the picture at `path` into a page. `found` is false when it shows no page. */
export async function makePage(path: string, kind: ScanPage['kind'], look: ScanPage['look']) {
  const file = await keepPhoto(path);
  // Not the size the camera gives: that is of the pixels as they lie, before they are turned upright.
  const { width, height } = await Image.getSize(file);
  const photoRatio = width / height;
  const corners = kind === 'page' ? await findPage(file) : undefined;
  const page: ScanPage = {
    id: importDeps.createId(),
    kind,
    photo: file,
    photoRatio,
    corners: corners ?? wholePicture,
    turns: 0,
    look,
    flat: file,
    ratio: photoRatio,
  };
  return { page: { ...page, ...(await flatten(page)) }, found: corners !== undefined };
}
