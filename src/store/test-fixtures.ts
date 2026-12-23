import { wholePicture } from '@/scan/corners';

import { rootReducer, type RootState } from './root';
import type { ScanPage } from './scan-slice';
import type { Folder, VaultDocument } from './types';

export const doc = (id: string, over: Partial<VaultDocument> = {}): VaultDocument => ({
  id,
  folderId: 'a',
  name: id,
  file: `files/${id}.pdf`,
  page: `pages/${id}.jpg`,
  pageCount: 1,
  pageRatio: 0.77,
  mimeType: 'application/pdf',
  size: 100,
  addedAt: 0,
  openedAt: null,
  ...over,
});

export const folder = (id: string, over: Partial<Folder> = {}): Folder => ({
  id,
  name: id,
  color: 'gold',
  createdAt: 0,
  ...over,
});

export const stateWith = (
  folders: Folder[],
  documents: VaultDocument[],
  settings: Partial<RootState['settings']> = {}
): RootState => {
  const base = rootReducer(undefined, { type: 'init' });
  return { ...base, vault: { folders, documents }, settings: { ...base.settings, ...settings } };
};

export const scanPage = (id: string, over: Partial<ScanPage> = {}): ScanPage => ({
  id,
  kind: 'page',
  photo: `${id}.jpg`,
  photoRatio: 0.75,
  corners: wholePicture,
  turns: 0,
  look: 'clean',
  flat: `${id}-flat.jpg`,
  ratio: 0.7,
  ...over,
});
