import type { PaperDetails } from '@/details/types';

export type FolderColor = 'gold' | 'fern' | 'tomato' | 'sky' | 'lilac' | 'stone';
export type SortKey = 'newest' | 'oldest' | 'name' | 'largest';
export type ThemeChoice = 'system' | 'light' | 'dark';

export type Folder = {
  id: string;
  name: string;
  color: FolderColor;
  createdAt: number;
  /** Set only when this folder overrides the default sort. */
  sort?: SortKey;
};

export type VaultDocument = {
  id: string;
  folderId: string;
  name: string;
  /** Relative to the document directory: the container path changes between installs. */
  file: string;
  /** Relative path of the first page as an image, or null when it could not be rendered. */
  page: string | null;
  pageCount: number;
  /** Width divided by height of the first page. */
  pageRatio: number;
  mimeType: string;
  size: number;
  addedAt: number;
  openedAt: number | null;
  /** What the paper says. Missing when it was never read. */
  details?: PaperDetails;
};
