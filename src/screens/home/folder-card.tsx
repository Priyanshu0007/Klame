import { StyleSheet, View, useWindowDimensions, Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { FolderListPreview } from '@/components/folder-list-preview';
import { PagePreview } from '@/components/page-image';
import { useSharedTag } from '@/components/shared-screen';
import { fileUri } from '@/files/vault-files';
import type { FolderSummary } from '@/store/selectors';
import {
  crossfadeTransition,
  folderColors,
  folderInk,
  motion,
  pageCurve,
  pageTransition,
  pressCurve,
  radius,
  space,
  type,
  useColors,
} from '@/theme';
import { countLabel } from '@/utils/format';

const TAB_WIDTH = 142;
const TAB_HEIGHT = 50;
/** Where the front panel starts, below the tab and the top of the pages. */
const FRONT_TOP = 44;
const NAME_TOP = FRONT_TOP + 14;
const MAX_TEXT_SCALE = 1.4;
/** Where the back of the folder starts, covering the lower part of its tab. */
const BACK_TOP = 24;
const MAX_COUNT_SCALE = 1.2;
/** Tabs step along the folder like the tabs in a real drawer. */
const TAB_POSITIONS = [0.05, 0.5, 0.92, 0.24, 0.72];

/** How much a folder's text grows with the phone's text size. */
export const textScale = (fontScale: number) => Math.min(Math.max(fontScale, 1), MAX_TEXT_SCALE);

type Props = {
  summary: FolderSummary;
  index: number;
  top: number;
  height: number;
  /** How much of the folder shows above the one in front of it. */
  visible: number;
  /** Slides out of the way while a folder behind it opens. */
  away: boolean;
  /** This folder is the one opening. */
  opening: boolean;
  onPress: (id: string) => void;
  onLongPress: (id: string) => void;
};

export function FolderCard({
  summary,
  index,
  top,
  height,
  visible,
  away,
  opening,
  onPress,
  onLongPress,
}: Props) {
  const colors = useColors();
  const { folder, count, latest } = summary;
  const { front, back } = folderColors[folder.color];
  const [pressed, setPressed] = useState(false);
  const { width: screenWidth, height: screenHeight, fontScale } = useWindowDimensions();
  const frontTag = useSharedTag('folder-front', folder.id);
  const nameTag = useSharedTag('folder-name', folder.id);
  const panelTag = useSharedTag('folder-panel', folder.id);
  const detailTag = useSharedTag('folder-detail', folder.id);

  const countScale = Math.min(Math.max(fontScale, 1), MAX_COUNT_SCALE);
  const width = screenWidth - space.md * 2;
  const position = TAB_POSITIONS[index % TAB_POSITIONS.length];
  const tabLeft = 18 + position * (width - TAB_WIDTH - 36);
  // Pages peek out on the sides the tab leaves free.
  const pageLefts =
    position < 0.35 ? [width - 154, width - 82] : position > 0.65 ? [24, 112] : [18, width - 104];

  return (
    <Animated.View
      style={[
        styles.card,
        {
          top,
          height,
          transform: [{ translateY: away ? screenHeight : 0 }],
          transitionProperty: 'transform',
          transitionDuration: motion.page,
          transitionTimingFunction: pageCurve,
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${folder.name}, ${countLabel(count, 'file')}`}
        accessibilityHint="Touch and hold to edit"
        accessibilityActions={[{ name: 'edit', label: 'Edit folder' }]}
        onAccessibilityAction={() => onLongPress(folder.id)}
        onPress={() => onPress(folder.id)}
        onLongPress={() => onLongPress(folder.id)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        // Screen readers tap the middle of this, so it leaves out the part other folders cover.
        style={{ height: visible }}>
        <View style={{ height }}>
          {/* Only the part behind the front lifts when pressed. The shared views stay where they are,
              or a folder would start opening from a different place after a short or a long press. */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [{ translateY: pressed && !opening ? -6 : 0 }],
                transitionProperty: 'transform',
                transitionDuration: motion.press,
                transitionTimingFunction: pressCurve,
              },
            ]}>
            <View style={[styles.tab, { left: tabLeft }]}>
              <Svg width={TAB_WIDTH} height={TAB_HEIGHT} style={StyleSheet.absoluteFill}>
                <Path
                  fill={back}
                  d="M0 24C7 24 12 19 12 12C12 5 18 0 26 0H116C124 0 130 5 130 12C130 19 135 24 142 24V50H0Z"
                />
              </Svg>
              <AppText
                variant="label"
                tone="onFolder"
                maxFontSizeMultiplier={MAX_COUNT_SCALE}
                // Sits right on top of the folder's back, so larger text grows upwards.
                style={[styles.count, { marginTop: BACK_TOP - type.label.lineHeight * countScale }]}>
                {countLabel(count, 'file')}
              </AppText>
            </View>
            <View style={[styles.back, { backgroundColor: back }]} />
            {latest.map((document, at) => (
              <PagePreview
                key={document.id}
                uri={document.page && fileUri(document.page)}
                style={[
                  styles.page,
                  at === 0 ? styles.firstPage : styles.secondPage,
                  { left: pageLefts[at] },
                ]}
              />
            ))}
          </Animated.View>
          {/* Only the visible strip moves, or it would cover the folders in front on its way back. */}
          <View style={[styles.front, styles.wholeFront, { backgroundColor: front }]} />
          <Animated.View
            sharedTransitionTag={frontTag}
            sharedTransitionStyle={pageTransition}
            style={[styles.front, { height: visible - FRONT_TOP, backgroundColor: front }]}
          />
          {/* The folder's list grows out of this line, with its first files already on it. */}
          <Animated.View
            sharedTransitionTag={panelTag}
            sharedTransitionStyle={pageTransition}
            style={[styles.panel, { top: visible - 1, backgroundColor: colors.panel }]}>
            {(pressed || opening) && <FolderListPreview id={folder.id} />}
          </Animated.View>
          {/* Hides that line while the folder is closed. */}
          <View style={[styles.line, { top: visible - 1, backgroundColor: front }]} />
          <Animated.Text
            sharedTransitionTag={nameTag}
            sharedTransitionStyle={pageTransition}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={[styles.name, { maxWidth: width - space.xl * 2 }]}>
            {folder.name}
          </Animated.Text>
          <Animated.View
            sharedTransitionTag={detailTag}
            sharedTransitionStyle={crossfadeTransition}
            style={[styles.detail, { marginTop: NAME_TOP + 31 * textScale(fontScale) }]}>
            <AppText variant="meta" tone="onFolder" numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              {latest[0] ? `Newest: ${latest[0].name}` : 'Nothing here yet'}
            </AppText>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', left: space.md, right: space.md },
  tab: { position: 'absolute', top: 0, width: TAB_WIDTH, height: TAB_HEIGHT },
  count: { textAlign: 'center' },
  back: {
    position: 'absolute',
    top: BACK_TOP,
    left: 0,
    right: 0,
    // Stops above the front's bottom corners, or its darker edge would show around them.
    bottom: radius.folder,
    borderRadius: radius.folder,
    borderCurve: 'continuous',
  },
  page: { position: 'absolute' },
  firstPage: { top: 13, width: 76, height: 99, transform: [{ rotate: '-3deg' }] },
  secondPage: { top: 17, width: 66, height: 86, transform: [{ rotate: '3.5deg' }] },
  front: {
    position: 'absolute',
    top: FRONT_TOP,
    left: 0,
    right: 0,
    borderTopLeftRadius: radius.folder,
    borderTopRightRadius: radius.folder,
    borderCurve: 'continuous',
  },
  wholeFront: {
    bottom: 0,
    borderBottomLeftRadius: radius.folder,
    borderBottomRightRadius: radius.folder,
  },
  line: { position: 'absolute', left: 0, right: 0, height: 1 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  name: {
    ...type.folderName,
    color: folderInk,
    position: 'absolute',
    left: space.xl,
    top: NAME_TOP,
  },
  detail: { marginHorizontal: space.xl },
});
