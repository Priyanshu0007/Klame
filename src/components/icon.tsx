import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';

const symbols = {
  add: { ios: 'plus', android: 'add' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  camera: { ios: 'camera', android: 'photo_camera' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
  crop: { ios: 'crop', android: 'crop' },
  delete: { ios: 'trash', android: 'delete' },
  details: { ios: 'list.bullet.rectangle', android: 'receipt_long' },
  edit: { ios: 'pencil', android: 'edit' },
  expand: { ios: 'arrow.up.left.and.arrow.down.right', android: 'open_in_full' },
  file: { ios: 'doc', android: 'description' },
  findPage: { ios: 'doc.viewfinder', android: 'document_scanner' },
  flashAuto: { ios: 'bolt.badge.automatic', android: 'flash_auto' },
  flashOff: { ios: 'bolt.slash', android: 'flash_off' },
  flashOn: { ios: 'bolt', android: 'flash_on' },
  folder: { ios: 'folder', android: 'folder' },
  forward: { ios: 'chevron.right', android: 'chevron_right' },
  look: { ios: 'circle.lefthalf.filled', android: 'contrast' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
  move: { ios: 'folder', android: 'drive_file_move' },
  newFolder: { ios: 'folder.badge.plus', android: 'create_new_folder' },
  recent: { ios: 'clock', android: 'schedule' },
  remove: { ios: 'minus', android: 'remove' },
  retake: { ios: 'arrow.counterclockwise', android: 'replay' },
  rotate: { ios: 'rotate.right', android: 'rotate_right' },
  search: { ios: 'magnifyingglass', android: 'search' },
  settings: { ios: 'slider.horizontal.3', android: 'tune' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  sort: { ios: 'arrow.up.arrow.down', android: 'swap_vert' },
  wholePicture: { ios: 'viewfinder', android: 'fullscreen' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof symbols;

type Props = { name: IconName; color: string; size?: number };

/** Decorative: whatever contains the icon carries the accessible label. */
export function Icon({ name, color, size = 22 }: Props) {
  const { fontScale } = useWindowDimensions();
  return (
    <SymbolView
      name={symbols[name]}
      // Android draws symbols as text, which would outgrow the box at large text sizes.
      size={Platform.OS === 'android' ? size / fontScale : size}
      tintColor={color}
      weight="semibold"
      style={[styles.box, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
