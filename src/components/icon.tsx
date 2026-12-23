import { SymbolView, type SymbolViewProps } from 'expo-symbols';

const symbols = {
  add: { ios: 'plus', android: 'add' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
  delete: { ios: 'trash', android: 'delete' },
  edit: { ios: 'pencil', android: 'edit' },
  folder: { ios: 'folder', android: 'folder' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  move: { ios: 'folder', android: 'drive_file_move' },
  newFolder: { ios: 'folder.badge.plus', android: 'create_new_folder' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  sort: { ios: 'arrow.up.arrow.down', android: 'swap_vert' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof symbols;

type Props = { name: IconName; color: string; size?: number };

/** Decorative: whatever contains the icon carries the accessible label. */
export function Icon({ name, color, size = 22 }: Props) {
  return (
    <SymbolView
      name={symbols[name]}
      size={size}
      tintColor={color}
      weight="semibold"
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
