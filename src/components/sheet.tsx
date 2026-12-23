import { ModalBottomSheet } from '@swmansion/react-native-bottom-sheet';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { radius, space, useColors } from '@/theme';

import { AppText } from './app-text';

type Props = { open: boolean; onClose: () => void; title?: string; children: ReactNode };

/** A floating card that is as tall as its content and stays above the keyboard. */
export function Sheet({ open, onClose, title, children }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  // The iOS home indicator may sit over the card. Android navigation buttons may not, and the
  // height of Android's keyboard leaves them out.
  const systemBar = Platform.OS === 'android' ? insets.bottom : 0;
  const bottom = space.sm + systemBar + (open ? keyboard : 0);

  return (
    <ModalBottomSheet
      index={open ? 1 : 0}
      detents={[0, { value: 'content', insets: { bottom, start: space.sm, end: space.sm } }]}
      lazy
      maxWidth={520}
      scrimColor={colors.scrim}
      scrimAccessibilityLabel="Close"
      onCloseRequest={onClose}
      onIndexChange={(index) => {
        if (index === 0) onClose();
      }}
      surface={<View style={[StyleSheet.absoluteFill, { backgroundColor: colors.panel }]} />}
      surfaceStyle={styles.surface}>
      <View style={styles.content}>
        <View style={[styles.handle, { backgroundColor: colors.line }]} />
        {title && (
          <AppText
            variant="folderName"
            accessibilityRole="header"
            maxFontSizeMultiplier={1.4}
            style={styles.title}>
            {title}
          </AppText>
        )}
        {children}
      </View>
    </ModalBottomSheet>
  );
}

const styles = StyleSheet.create({
  surface: { borderRadius: radius.sheet, borderCurve: 'continuous' },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl },
  handle: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center' },
  title: { textAlign: 'center', marginTop: space.xl, marginBottom: space.lg },
});
