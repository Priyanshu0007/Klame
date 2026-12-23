import { useAppSelector } from '@/store';
import { selectFolder } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { folderColors, folderInk, palettes, useColors, useIsDark } from '@/theme';

/** What papers lie on: their folder's colour, and the text colour that goes with it. */
export function useFolderLook(folderId: string | undefined) {
  const isDark = useIsDark();
  const colors = useColors();
  const folder = useAppSelector((state) => (folderId ? selectFolder(state, folderId) : undefined));
  // Papers that are in no folder yet.
  if (!folderId) return { folder, isDark, ground: colors.ground, text: colors.ink };
  const { front, night } = folderColors[folder?.color ?? 'stone'];
  return {
    folder,
    isDark,
    ground: isDark ? night : front,
    text: isDark ? palettes.dark.ink : folderInk,
  };
}

export const useDocumentLook = (document: VaultDocument) => useFolderLook(document.folderId);
