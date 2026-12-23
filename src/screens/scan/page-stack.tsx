import type { ComponentRef, Ref } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PagePreview } from '@/components/page-image';
import { PressScale } from '@/components/press-scale';
import type { ScanPage } from '@/store/scan-slice';
import { folderInk, paper, radius, touchSize } from '@/theme';
import { countLabel } from '@/utils/format';

type Props = {
  ref?: Ref<ComponentRef<typeof View>>;
  pages: ScanPage[];
  /** A picture is still being straightened. */
  making: boolean;
  onPress: () => void;
};

export const stackSize = { width: 48, height: 62 };

/** The pages so far: the last on top, and how many there are. */
export function PageStack({ ref, pages, making, onPress }: Props) {
  const last = pages.at(-1);
  if (!last && !making) return <View ref={ref} collapsable={false} style={styles.stack} />;
  return (
    <PressScale
      accessibilityLabel={last ? `Review ${countLabel(pages.length, 'page')}` : 'Straightening the page'}
      disabled={!last}
      hitSlop={8}
      onPress={onPress}
      style={styles.stack}>
      <View ref={ref} collapsable={false} style={StyleSheet.absoluteFill}>
        {pages.length > 1 && <View style={[styles.sheet, styles.behind]} />}
        {last ? (
          <PagePreview uri={last.flat} style={styles.sheet} />
        ) : (
          <View style={[styles.sheet, styles.empty]} />
        )}
      </View>
      {making ? (
        <ActivityIndicator color={last ? folderInk : paper} />
      ) : (
        <View style={styles.badge}>
          <AppText variant="label" maxFontSizeMultiplier={1.2} style={styles.count}>
            {pages.length}
          </AppText>
        </View>
      )}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  stack: {
    width: Math.max(stackSize.width, touchSize),
    height: stackSize.height,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: { ...StyleSheet.absoluteFill, backgroundColor: paper, borderRadius: radius.paperRow },
  behind: { opacity: 0.55, transform: [{ rotate: '7deg' }] },
  empty: { backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  badge: {
    position: 'absolute',
    top: -9,
    right: -9,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: radius.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: paper,
    boxShadow: '0 1px 4px rgba(10, 13, 17, 0.4)',
  },
  count: { color: folderInk, fontVariant: ['tabular-nums'] },
});
