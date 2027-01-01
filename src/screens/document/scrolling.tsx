import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme';

/** Leaves enough of the paper in view to tap next to the sheet. */
const ABOVE_SHEET = 72;
/** The sheet's handle, and its room at the bottom. */
const SHEET_EDGES = 40;
/** The title of one line, with the button that goes back. */
export const PART_HEADER = 76;

type Props = {
  /** How much of the sheet's height is taken by what does not scroll. */
  below?: number;
  children: ReactNode;
};

/** The part of a sheet that scrolls: as tall as what is in it, until there is no more room. */
export function Scrolling({ below = 0, children }: Props) {
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      alwaysBounceVertical={false}
      keyboardShouldPersistTaps="handled"
      style={[styles.scrolling, { maxHeight: height - top - bottom - ABOVE_SHEET - SHEET_EDGES - below }]}
      contentContainerStyle={styles.scrolled}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // As wide as the sheet, for a calendar that needs all of it.
  scrolling: { marginHorizontal: -space.xl },
  scrolled: { paddingHorizontal: space.xl },
});
