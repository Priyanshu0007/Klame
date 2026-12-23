import { StyleSheet, View } from 'react-native';

import type { FolderColor } from '@/store/types';
import { folderColors } from '@/theme';

/** A small folder in the folder's colour, used beside its name. */
export function FolderMark({ color, size = 34 }: { color: FolderColor; size?: number }) {
  const { front, back } = folderColors[color];
  const corner = size * 0.13;
  return (
    <View style={{ width: size, height: size * 0.8 }}>
      <View
        style={[
          styles.tab,
          {
            width: size * 0.5,
            backgroundColor: back,
            borderTopLeftRadius: corner,
            borderTopRightRadius: corner,
          },
        ]}
      />
      <View
        style={[styles.front, { top: size * 0.15, borderRadius: corner, backgroundColor: front }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { position: 'absolute', top: 0, left: 0, bottom: '30%' },
  front: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
