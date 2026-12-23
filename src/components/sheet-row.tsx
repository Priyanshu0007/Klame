import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { mix, space, touchSize, useColors } from '@/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

type Props = {
  title: string;
  icon?: IconName;
  /** Shown in place of an icon, such as a folder in its colour. */
  leading?: ReactNode;
  detail?: string;
  selected?: boolean;
  /** Fill of the selected row. */
  selectedColor?: string;
  danger?: boolean;
  onPress: () => void;
};

export function SheetRow({
  title,
  icon,
  leading,
  detail,
  selected,
  selectedColor,
  danger,
  onPress,
}: Props) {
  const colors = useColors();
  // With large text there is no room for both on one line.
  const stacked = useWindowDimensions().fontScale > 1.4;
  const tint = danger ? colors.danger : colors.ink;
  const selectedFill = selectedColor ? mix(selectedColor, colors.panel, 0.34) : colors.ground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: selected ? selectedFill : pressed ? colors.ground : 'transparent' },
      ]}>
      {(leading || icon) && (
        <View style={styles.leading}>{leading ?? <Icon name={icon!} color={tint} />}</View>
      )}
      <View style={[styles.text, !stacked && styles.inline]}>
        <AppText
          variant="rowName"
          numberOfLines={stacked ? 3 : 2}
          style={[!stacked && styles.title, { color: tint }]}>
          {title}
        </AppText>
        {detail && (
          <AppText variant="meta" tone={selected ? 'ink' : 'inkSecondary'}>
            {detail}
          </AppText>
        )}
      </View>
      {selected && !selectedColor && <Icon name="check" color={colors.ink} size={18} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchSize + space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  leading: { width: 34, alignItems: 'center' },
  text: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { flex: 1 },
});
