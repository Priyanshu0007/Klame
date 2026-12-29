import { StatusBar } from 'expo-status-bar';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { FolderHeader, folderNameTop } from '@/components/folder-header';
import { FolderListPreview } from '@/components/folder-list-preview';
import { useAppSelector } from '@/store';
import { selectFolderSort, type FolderSummary } from '@/store/selectors';
import { folderColors, radius, space, useColors } from '@/theme';
import type { ListPlace } from '@/utils/open-folder';

import { CARD_MARGIN } from './folder-card';
import { FRONT_TOP, NAME_TOP, type FolderFrame } from './folder-geometry';

type Props = {
  summary: FolderSummary;
  /** The line under the name on the card, and how far below the name it is. */
  detail: string;
  detailTop: number;
  /** Whether this is the folder that moves, and not one that is only touched. */
  isOpen: boolean;
  /** 0 is the card, 1 is the whole screen. */
  open: SharedValue<number>;
  /** The card's top edge on the screen. */
  cardTop: SharedValue<number>;
  frame: SharedValue<FolderFrame>;
  place?: ListPlace;
  /** The folder is on its way to its own screen. */
  opening: boolean;
  onHeaderHeight: (height: number) => void;
};

/**
 * The folder growing out of its card until it looks exactly like its own screen, which then takes
 * its place. It grows here and not between two screens, because a shared element waits until the
 * other screen is there, and the folder has to move as soon as it is tapped.
 *
 * Only transforms and opacity change. The clip moves over views that stay still, and the views that
 * hold text are stretched back, so nothing is laid out again on the way.
 */
export function OpeningFolder({
  summary,
  detail,
  detailTop,
  isOpen,
  open,
  cardTop,
  frame,
  place,
  opening,
  onHeaderHeight,
}: Props) {
  const { folder, count } = summary;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const sort = useAppSelector((state) => selectFolderSort(state, folder.id));
  const clipHeight = height + radius.folder;
  const nameTop = folderNameTop(insets.top);

  const layer = useAnimatedStyle(() => ({
    // The card already looks the same, so it can stand in until the folder moves.
    opacity: isOpen && open.get() > 0 ? 1 : 0,
    transform: [{ translateY: -cardTop.get() }],
  }));
  const clip = useAnimatedStyle(() => ({
    transform: [
      { translateY: frame.get().bottom - clipHeight },
      { scaleX: frame.get().scaleX },
    ],
  }));
  const stage = useAnimatedStyle(() => ({
    transform: [{ translateY: clipHeight - frame.get().bottom }],
  }));
  const front = useAnimatedStyle(() => ({ transform: [{ translateY: frame.get().front }] }));
  const list = useAnimatedStyle(() => ({ transform: [{ translateY: frame.get().list }] }));
  const listContent = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 / frame.get().scaleX }] }));
  const header = useAnimatedStyle(() => ({
    transform: [
      { translateY: frame.get().front + radius.folder },
      { scaleX: 1 / frame.get().scaleX },
    ],
  }));
  // From where the name is on the card, which is also indented by the margin of the card.
  const name = useAnimatedStyle(() => ({
    transform: [
      { translateX: (1 - open.get()) * CARD_MARGIN },
      { translateY: (1 - open.get()) * (NAME_TOP - FRONT_TOP - radius.folder - nameTop) },
    ],
  }));
  const cardDetail = useAnimatedStyle(() => ({
    opacity: interpolate(open.get(), [0, 0.15], [1, 0], 'clamp'),
  }));
  const rest = useAnimatedStyle(() => ({
    opacity: interpolate(open.get(), [0.5, 0.95], [0, 1], 'clamp'),
  }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.layer, { width, height: clipHeight }, layer]}>
      {/* The folder's colour is light in dark mode too. */}
      {opening && <StatusBar style="dark" />}
      <Animated.View style={[styles.clip, clip]}>
        <Animated.View style={[StyleSheet.absoluteFill, stage]}>
          <Animated.View
            style={[styles.front, { backgroundColor: folderColors[folder.color].front }, front]}
          />
          <Animated.View style={[styles.header, header]}>
            <FolderHeader
              name={folder.name}
              count={count}
              sort={sort}
              onHeight={onHeaderHeight}
              nameStyle={name}
              restStyle={rest}
            />
            <Animated.View style={[styles.detail, { top: nameTop }, name]}>
              <Animated.View style={[{ marginTop: detailTop }, cardDetail]}>
                <AppText variant="meta" tone="onFolder" numberOfLines={1} maxFontSizeMultiplier={1.4}>
                  {detail}
                </AppText>
              </Animated.View>
            </Animated.View>
          </Animated.View>
          <Animated.View style={[styles.list, { backgroundColor: colors.panel }, list]}>
            <Animated.View style={[StyleSheet.absoluteFill, listContent]}>
              <View style={StyleSheet.absoluteFill}>
                <FolderListPreview id={folder.id} place={place} />
              </View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: -CARD_MARGIN },
  clip: {
    ...StyleSheet.absoluteFill,
    borderBottomLeftRadius: radius.folder,
    borderBottomRightRadius: radius.folder,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  front: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: radius.folder,
    borderTopRightRadius: radius.folder,
    borderCurve: 'continuous',
  },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  detail: { position: 'absolute', left: space.xl, right: space.xl },
  list: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
