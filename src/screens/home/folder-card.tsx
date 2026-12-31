import { PixelRatio, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Keyframe,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useState, type ReactNode } from 'react';

import { AppText } from '@/components/app-text';
import { PagePreview } from '@/components/page-image';
import { fileUri } from '@/files/vault-files';
import { haptics } from '@/haptics';
import type { FolderSummary } from '@/store/selectors';
import {
  arriveEasing,
  folderColors,
  folderInk,
  motion,
  pageCurve,
  pressCurve,
  radius,
  space,
  type,
} from '@/theme';
import { countLabel } from '@/utils/format';

import { ArrivingFront, SplashBack } from './arriving-folder';
import { FRONT_TOP, NAME_TOP } from './folder-geometry';
import type { Arrival } from './use-arrival';

/** On a whole pixel, so an open folder lines up with its own screen exactly. */
export const CARD_MARGIN = PixelRatio.roundToNearestPixel(space.md);
const TAB_WIDTH = 142;
const TAB_HEIGHT = 50;
const MAX_TEXT_SCALE = 1.4;
/** Where the back of the folder starts, covering the lower part of its tab. */
const BACK_TOP = 24;
const MAX_COUNT_SCALE = 1.2;
/** Tabs step along the folder like the tabs in a real drawer. */
const TAB_POSITIONS = [0.05, 0.5, 0.92, 0.24, 0.72];

/** How much a folder's text grows with the phone's text size. */
export const textScale = (fontScale: number) => Math.min(Math.max(fontScale, 1), MAX_TEXT_SCALE);

const away = { opacity: 0, transform: [{ translateY: 36 }, { scale: 0.94 }] };
const inPlace = { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
/** A deleted folder drops out of the drawer, while the ones in front close up. */
const dropOut = new Keyframe({ 0: inPlace, 100: { ...away, easing: arriveEasing } })
  .duration(motion.reflow * 0.8)
  .reduceMotion(ReduceMotion.System);
const dropIn = new Keyframe({ 0: away, 100: { ...inPlace, easing: arriveEasing } })
  .duration(motion.reflow)
  .reduceMotion(ReduceMotion.System);

/** Moves what depends on a folder's place, when that place changes. */
export function useSlide() {
  const reducedMotion = useReducedMotion();
  return (property: 'transform' | 'height') => ({
    transitionProperty: property,
    transitionDuration: reducedMotion ? 0 : motion.reflow,
    transitionTimingFunction: pageCurve,
  });
}

type Props = {
  summary: FolderSummary;
  index: number;
  top: number;
  height: number;
  /** How much of the folder shows above the one in front of it. */
  visible: number;
  /** How far the folder that is opening behind this one pushes it down. */
  push?: SharedValue<number>;
  /** While the app opens, how the folder gets to its place. */
  arrival?: Arrival;
  /** Draws the folder growing out of its card. It is there from the first touch, ready to move. */
  renderOpen: (detail: string, detailTop: number) => ReactNode;
  isOpen: boolean;
  onPress: (id: string) => void;
  onLongPress: (id: string) => void;
};

export function FolderCard({
  summary,
  index,
  top,
  height,
  visible,
  push,
  arrival,
  renderOpen,
  isOpen,
  onPress,
  onLongPress,
}: Props) {
  const { folder, count, latest } = summary;
  const { front, back } = folderColors[folder.color];
  const [pressed, setPressed] = useState(false);
  const { width: screenWidth, fontScale } = useWindowDimensions();
  /** Set when this is the folder that was on the splash screen. */
  const splash = index === 0 ? arrival?.frame : undefined;
  const moved = useAnimatedStyle(() => {
    const { x, y, scale } = splash?.get() ?? { x: 0, y: push?.get() ?? 0, scale: 1 };
    return {
      transform: [
        { translateX: x },
        { translateY: arrival && !splash ? arrival.left(index) : y },
        { scale },
      ],
    };
  });
  const raised = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - (splash?.get().raised ?? 1)) * FRONT_TOP }],
  }));
  const words = useAnimatedStyle(() => ({ opacity: splash?.get().labelled ?? 1 }));
  const slide = useSlide();
  const detail = latest[0] ? `Newest: ${latest[0].name}` : 'Nothing here yet';
  const detailTop = 31 * textScale(fontScale);

  const countScale = Math.min(Math.max(fontScale, 1), MAX_COUNT_SCALE);
  const width = screenWidth - CARD_MARGIN * 2;
  const position = TAB_POSITIONS[index % TAB_POSITIONS.length];
  const tabLeft = 18 + position * (width - TAB_WIDTH - 36);
  // Pages peek out on the sides the tab leaves free.
  const pageLefts =
    position < 0.35 ? [width - 154, width - 82] : position > 0.65 ? [24, 112] : [18, width - 104];

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.slot, { height, transform: [{ translateY: top }] }, slide('transform')]}>
      <Animated.View
        pointerEvents="box-none"
        entering={dropIn}
        exiting={dropOut}
        style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.card, moved]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${folder.name}, ${countLabel(count, 'file')}`}
            accessibilityHint="Touch and hold to edit"
            accessibilityActions={[{ name: 'edit', label: 'Edit folder' }]}
            onAccessibilityAction={() => onLongPress(folder.id)}
            onPress={() => onPress(folder.id)}
            onLongPress={() => {
              haptics.hold();
              onLongPress(folder.id);
            }}
            onPressIn={() => setPressed(true)}
            onPressOut={() => setPressed(false)}
            // Screen readers tap the middle of this, so it leaves out the part other folders cover.
            style={{ height: visible }}>
            <View style={{ height }}>
              {splash && <SplashBack frame={splash} width={width} />}
              <Animated.View style={[StyleSheet.absoluteFill, raised]}>
                {/* Only the part behind the front lifts when pressed. The front stays where it is, or a
                    folder would start opening from a different place after a short or a long press. */}
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      transform: [{ translateY: pressed && !isOpen ? -6 : 0 }],
                      transitionProperty: 'transform',
                      transitionDuration: motion.press,
                      transitionTimingFunction: pressCurve,
                    },
                  ]}>
                  <Animated.View
                    style={[styles.tab, { transform: [{ translateX: tabLeft }] }, slide('transform')]}>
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
                  </Animated.View>
                  <View style={[styles.back, { backgroundColor: back }]} />
                  {latest.map((document, at) => (
                    <Animated.View
                      key={document.id}
                      style={[
                        styles.page,
                        { transform: [{ translateX: pageLefts[at] }] },
                        slide('transform'),
                      ]}>
                      <PagePreview
                        uri={document.page && fileUri(document.page)}
                        style={at === 0 ? styles.firstPage : styles.secondPage}
                      />
                    </Animated.View>
                  ))}
                </Animated.View>
              </Animated.View>
              {splash ? (
                <ArrivingFront frame={splash} color={front} />
              ) : (
                <View style={[styles.front, { backgroundColor: front }]} />
              )}
              <Animated.View style={[StyleSheet.absoluteFill, words]}>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_TEXT_SCALE}
                  style={[styles.name, { maxWidth: width - space.xl * 2 }]}>
                  {folder.name}
                </Text>
                <View style={[styles.detail, { marginTop: NAME_TOP + detailTop }]}>
                  <AppText variant="meta" tone="onFolder" numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
                    {detail}
                  </AppText>
                </View>
              </Animated.View>
            </View>
          </Pressable>
          {(pressed || isOpen) && renderOpen(detail, detailTop)}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', top: 0, left: CARD_MARGIN, right: CARD_MARGIN },
  card: {
    ...StyleSheet.absoluteFill,
    transformOrigin: 'left top',
  },
  tab: { position: 'absolute', top: 0, left: 0, width: TAB_WIDTH, height: TAB_HEIGHT },
  count: { textAlign: 'center' },
  back: {
    position: 'absolute',
    top: BACK_TOP,
    left: 0,
    right: 0,
    // Stops well above the front's bottom corners, or its darker edge would show around them. It
    // also has to stay behind the front when it waits further down, as the app opens.
    bottom: radius.folder + FRONT_TOP,
    borderRadius: radius.folder,
    borderCurve: 'continuous',
  },
  page: { position: 'absolute', left: 0 },
  firstPage: { marginTop: 13, width: 76, height: 99, transform: [{ rotate: '-3deg' }] },
  secondPage: { marginTop: 17, width: 66, height: 86, transform: [{ rotate: '3.5deg' }] },
  front: {
    position: 'absolute',
    top: FRONT_TOP,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.folder,
    borderCurve: 'continuous',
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
