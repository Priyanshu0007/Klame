import type { PhotoFile } from 'react-native-vision-camera';

import { importDeps } from '@/files/vault-files';
import type { ScanPage } from '@/store/scan-slice';

import { wholePicture } from './corners';
import { findPage, flatten, keepPhoto } from './scan-files';

type Photo = Pick<PhotoFile, 'filePath' | 'width' | 'height' | 'orientation'>;

/** Turns a picture the camera just took into a page. `found` is false when it shows no page. */
export async function makePage(photo: Photo, kind: ScanPage['kind'], look: ScanPage['look']) {
  const file = await keepPhoto(photo.filePath);
  const corners = kind === 'page' ? await findPage(file) : undefined;
  // The camera writes its pixels lying on their side, and notes how to turn them.
  const lying = photo.orientation === 'left' || photo.orientation === 'right';
  const photoRatio = lying ? photo.height / photo.width : photo.width / photo.height;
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
