import { useAppSelector } from '@/store';
import { selectFolder } from '@/store/selectors';
import type { VaultDocument } from '@/store/types';
import { folderColors, folderInk, palettes, useIsDark } from '@/theme';

/** What a document lies on: its folder's colour, and the text colour that goes with it. */
export function useDocumentLook(document: VaultDocument) {
  const isDark = useIsDark();
  const folder = useAppSelector((state) => selectFolder(state, document.folderId));
  const { front, night } = folderColors[folder?.color ?? 'stone'];
  return {
    folder,
    isDark,
    ground: isDark ? night : front,
    text: isDark ? palettes.dark.ink : folderInk,
  };
}
