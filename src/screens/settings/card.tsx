import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space, useColors } from '@/theme';

export function Card({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.panel }]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, borderCurve: 'continuous', padding: space.xl, gap: space.md },
});
