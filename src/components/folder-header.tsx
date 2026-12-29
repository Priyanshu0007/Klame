import { ActivityIndicator, StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SortKey } from '@/store/types';
import { folderInk, radius, space, touchSize, type } from '@/theme';
import { countLabel } from '@/utils/format';

import { AppText } from './app-text';
import { RoundButton } from './button';
import { Icon } from './icon';
import { PressScale } from './press-scale';
import { sortLabels } from './sheets/sort-sheet';

/** Where the folder's name starts, measured from the top of the screen. */
export const folderNameTop = (safeTop: number) => safeTop + space.sm + touchSize + space.xl;

type Props = {
  name: string;
  count: number;
  sort: SortKey;
  importing?: boolean;
  onBack?: () => void;
  onEdit?: () => void;
  onAdd?: () => void;
  onSort?: () => void;
  onHeight?: (height: number) => void;
  /** Moves the name while the folder opens. */
  nameStyle?: AnimatedStyle<TextStyle>;
  /** Fades everything but the name while the folder opens. */
  restStyle?: AnimatedStyle<ViewStyle>;
};

const nothing = () => {};

/** The top of an open folder. The folder card on Home carries the same one while it opens. */
export function FolderHeader({
  name,
  count,
  sort,
  importing,
  onBack = nothing,
  onEdit = nothing,
  onAdd = nothing,
  onSort = nothing,
  onHeight,
  nameStyle,
  restStyle,
}: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View onLayout={onHeight && (({ nativeEvent }) => onHeight(nativeEvent.layout.height))}>
      <Animated.View style={[styles.bar, { paddingTop: insets.top + space.sm }, restStyle]}>
        <RoundButton icon="back" label="Back" variant="glass" onPress={onBack} />
        <View style={styles.spacer} />
        <RoundButton icon="edit" label="Edit folder" variant="glass" onPress={onEdit} />
        <RoundButton icon="add" label="Add files" variant="glass" onPress={onAdd} />
      </Animated.View>

      <View style={styles.header}>
        <Animated.Text
          accessibilityRole="header"
          numberOfLines={2}
          maxFontSizeMultiplier={1.4}
          style={[styles.name, nameStyle]}>
          {name}
        </Animated.Text>
        <Animated.View style={[styles.summary, restStyle]}>
          <View style={styles.count}>
            <AppText variant="meta" tone="onFolder">
              {importing ? 'Adding files…' : countLabel(count, 'file')}
            </AppText>
            {importing && <ActivityIndicator size="small" color={folderInk} />}
          </View>
          {count > 1 && (
            <PressScale
              accessibilityLabel={`Sorted by ${sortLabels[sort].full}. Change`}
              hitSlop={space.sm}
              onPress={onSort}
              style={styles.sort}>
              <Icon name="sort" color={folderInk} size={16} />
              <AppText variant="label" tone="onFolder" maxFontSizeMultiplier={1.4}>
                {sortLabels[sort].short}
              </AppText>
            </PressScale>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg },
  spacer: { flex: 1 },
  header: { paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.lg },
  name: { ...type.folderName, color: folderInk, alignSelf: 'flex-start' },
  summary: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sort: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.round,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
});
