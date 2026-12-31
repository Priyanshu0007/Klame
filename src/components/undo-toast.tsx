import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Animated, { Keyframe, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFullScreen } from '@/hooks/use-full-screen';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppDispatch, useAppSelector } from '@/store';
import { undoEnded, type RemovedFolder } from '@/store/undo-slice';
import { folderRestored } from '@/store/vault-slice';
import { arriveEasing, folderColors, folderInk, motion, pressCurve, radius, space } from '@/theme';
import { countLabel } from '@/utils/format';

import { AppText } from './app-text';
import { FolderMark } from './folder-mark';
import { PressScale } from './press-scale';

/** How long a deletion can be undone. Screen readers need some of it to get to the button. */
const SHOWN = 6000;
const SHOWN_TO_SCREEN_READER = 20000;

/** How far the search bar reaches above the keyboard it rides on, on either platform. */
const SEARCH_BAR = 60;

const below = { opacity: 0, transform: [{ translateY: 20 }, { scale: 0.96 }] };
const inPlace = { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
const rise = new Keyframe({ 0: below, 100: { ...inPlace, easing: arriveEasing } })
  .duration(motion.toast)
  .reduceMotion(ReduceMotion.System);
const sink = new Keyframe({ 0: inPlace, 100: { ...below, easing: arriveEasing } })
  .duration(motion.settle)
  .reduceMotion(ReduceMotion.System);

/** Offers to bring back the folder that was just deleted, for a few seconds, above the tab bar. */
export function UndoToast() {
  const removed = useAppSelector((state) => state.undo.folder);
  const dispatch = useAppDispatch();
  // A document and the camera have their own buttons where this would be.
  const fullScreen = useFullScreen();
  const bottom = useTabBar().top + space.md;
  const lift = Math.max(0, useSearchBarTop() + space.md - bottom);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!removed) return;
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(`${titleOf(removed)}. You can undo this.`);
    }
    const end = () => dispatch(undoEnded());
    let timer = setTimeout(end, SHOWN);
    let over = false;
    void AccessibilityInfo.isScreenReaderEnabled().then((reading) => {
      if (!reading || over) return;
      clearTimeout(timer);
      timer = setTimeout(end, SHOWN_TO_SCREEN_READER);
    });
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [removed, dispatch]);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.place,
        {
          bottom,
          transform: [{ translateY: -lift }],
          transitionProperty: 'transform',
          transitionDuration: reducedMotion ? 0 : motion.toast,
          transitionTimingFunction: pressCurve,
        },
      ]}>
      {removed && !fullScreen && (
        <Animated.View
          key={removed.folder.id}
          entering={rise}
          exiting={sink}
          accessibilityLiveRegion="polite"
          style={styles.toast}>
          <FolderMark color={removed.folder.color} size={32} />
          <View style={styles.text}>
            <AppText variant="label" maxFontSizeMultiplier={1.4} style={styles.title}>
              {titleOf(removed)}
            </AppText>
            <AppText variant="meta" numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.name}>
              {removed.folder.name}
            </AppText>
          </View>
          <PressScale
            accessibilityLabel="Undo"
            accessibilityHint={`Brings back ${removed.folder.name}`}
            hitSlop={space.sm}
            onPress={() => dispatch(folderRestored(removed))}
            style={[styles.undo, { backgroundColor: folderColors[removed.folder.color].front }]}>
            <AppText variant="label" tone="onFolder" maxFontSizeMultiplier={1.4}>
              Undo
            </AppText>
          </PressScale>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** The top edge of the search bar while it rides on the keyboard, or 0. */
function useSearchBarTop() {
  const searching = useSegments()[0] === '(search)';
  const keyboard = useKeyboardHeight();
  const insets = useSafeAreaInsets();
  if (!searching || keyboard === 0) return 0;
  // The height of Android's keyboard leaves the navigation buttons out.
  return keyboard + (Platform.OS === 'android' ? insets.bottom : 0) + SEARCH_BAR;
}

const titleOf = ({ documents, movedTo }: RemovedFolder) =>
  documents.length === 0 || movedTo
    ? 'Folder deleted'
    : `Folder and ${countLabel(documents.length, 'file')} deleted`;

const styles = StyleSheet.create({
  // As large as the toast: on iOS, touches do not reach what is outside its parent.
  place: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  // Dark in both modes, so every folder colour stands out on it.
  toast: {
    width: '100%',
    maxWidth: 480,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.md,
    borderRadius: radius.folder,
    borderCurve: 'continuous',
    backgroundColor: folderInk,
    // The outline is for dark mode, where a shadow does not show.
    boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.1), 0 6px 24px rgba(10, 13, 17, 0.28)',
  },
  text: { flex: 1 },
  title: { color: '#FFFFFF' },
  name: { color: 'rgba(255, 255, 255, 0.7)' },
  undo: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
  },
});
