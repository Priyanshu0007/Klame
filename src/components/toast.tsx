import type { UnknownAction } from '@reduxjs/toolkit';
import { useSegments } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import Animated, { Keyframe, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { useTabBar } from '@/hooks/use-tab-bar';
import { useAppDispatch } from '@/store';
import { arriveEasing, folderInk, motion, pressCurve, radius, space } from '@/theme';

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

/** Where a message lies: above the tab bar, and above the search bar while someone types there. */
export function ToastPlace({ children }: { children: ReactNode }) {
  const bottom = useTabBar().top + space.md;
  const lift = Math.max(0, useSearchBarTop() + space.md - bottom);
  const reducedMotion = useReducedMotion();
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
      {children}
    </Animated.View>
  );
}

/** A message that comes and goes by itself. Screen readers say what is in it when it changes. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={rise} exiting={sink} accessibilityLiveRegion="polite" style={styles.toast}>
      {children}
    </Animated.View>
  );
}

/** Screen readers need some of it to get to what can be pressed. */
const SHOWN_TO_SCREEN_READER = 20000;

/**
 * Says `message` to screen readers, and ends it after `shown` milliseconds. Starts over when `about`
 * changes, and does nothing while that is null.
 */
export function useToastTime(
  about: object | string | null,
  message: string | null,
  shown: number,
  end: () => UnknownAction
) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!about || !message) return;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    const close = () => dispatch(end());
    let timer = setTimeout(close, shown);
    let over = false;
    void AccessibilityInfo.isScreenReaderEnabled().then((reading) => {
      if (!reading || over) return;
      clearTimeout(timer);
      timer = setTimeout(close, SHOWN_TO_SCREEN_READER);
    });
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [about, message, shown, end, dispatch]);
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

/** Text on a toast, which looks the same in both modes. */
export const toastInk = { title: '#FFFFFF', note: 'rgba(255, 255, 255, 0.7)' };

const styles = StyleSheet.create({
  // As large as the toast: on iOS, touches do not reach what is outside its parent.
  place: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  // Dark in both modes, so every folder colour stands out on it.
  toast: {
    width: '100%',
    maxWidth: 480,
    minHeight: 64,
    justifyContent: 'center',
    borderRadius: radius.folder,
    borderCurve: 'continuous',
    backgroundColor: folderInk,
    // The outline is for dark mode, where a shadow does not show.
    boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.1), 0 6px 24px rgba(10, 13, 17, 0.28)',
  },
});
