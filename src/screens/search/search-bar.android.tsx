import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabIcon, tabs, useFloatingSurface } from '@/components/floating-tabs';
import { Icon } from '@/components/icon';
import { PressScale } from '@/components/press-scale';
import { floatingBar, radius, space, type, useColors, useIsDark } from '@/theme';
import { connectSearchField, searchOpenedFrom } from '@/utils/open-search';

import type { SearchBarProps } from './search-bar';

const HEIGHT = 52;
/** Keeps the bar centred where the tab bar is on the other screens. */
const REST = floatingBar.gap + (floatingBar.height - HEIGHT) / 2;
const CIRCLE_AND_GAP = HEIGHT + space.sm;

/**
 * Works like the search bar iOS draws. It takes the tab bar's place, with a way back to the tab it
 * was opened from, and rides on top of the keyboard while that is open.
 */
export function SearchBar({ value, onChangeText }: SearchBarProps) {
  const colors = useColors();
  const isDark = useIsDark();
  const surface = useFloatingSurface();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [from, setFrom] = useState(searchOpenedFrom);
  const { height, progress } = useReanimatedKeyboardAnimation();
  const tab = tabs.find(({ name }) => name === from) ?? tabs[0];

  // Tapping Search opens the keyboard. Coming back from a document does not.
  useEffect(
    () => connectSearchField({ opened: setFrom, openKeyboard: () => input.current?.focus() }),
    []
  );

  const leave = () => {
    input.current?.blur();
    navigation.getParent()?.navigate(tab.name);
  };

  // `height` goes from 0 to minus the height of the keyboard.
  const restBottom = insets.bottom + REST;
  const ride = useAnimatedStyle(() => ({
    left: interpolate(progress.get(), [0, 1], [space.xl, space.sm]),
    right: interpolate(progress.get(), [0, 1], [space.xl, space.sm]),
    transform: [{ translateY: height.get() + progress.get() * (restBottom - space.sm) }],
  }));
  const makeRoom = useAnimatedStyle(() => ({
    marginLeft: interpolate(progress.get(), [0, 1], [CIRCLE_AND_GAP, 0]),
  }));
  const giveWay = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [1, 0], 'clamp'),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, 0.7]) }],
  }));

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.bar, { bottom: restBottom }, ride]}>
      <Animated.View style={[styles.back, giveWay]}>
        <PressScale
          accessibilityLabel={`Back to ${tab.label}`}
          onPress={leave}
          style={[styles.circle, surface]}>
          <TabIcon tab={tab} />
        </PressScale>
      </Animated.View>
      <Animated.View style={[styles.field, surface, makeRoom]}>
        <Icon name="search" color={colors.ink} size={24} />
        <TextInput
          ref={input}
          accessibilityLabel="File or folder name"
          placeholder="File or folder name"
          placeholderTextColor={colors.inkSecondary}
          value={value}
          onChangeText={onChangeText}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          keyboardAppearance={isDark ? 'dark' : 'light'}
          selectionColor={colors.inkSecondary}
          maxFontSizeMultiplier={1.4}
          style={[styles.input, { color: colors.ink }]}
        />
        {value !== '' && (
          <PressScale
            accessibilityLabel="Clear text"
            hitSlop={space.md}
            onPress={() => onChangeText('')}>
            <View style={[styles.clear, { backgroundColor: colors.inkSecondary }]}>
              <Icon name="close" color={colors.panel} size={15} />
            </View>
          </PressScale>
        )}
      </Animated.View>
      <PressScale
        accessibilityLabel="Close search"
        onPress={() => {
          onChangeText('');
          leave();
        }}
        style={[styles.circle, surface]}>
        <Icon name="close" color={colors.ink} size={26} />
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // In front of the list, which comes after it.
  bar: { position: 'absolute', zIndex: 1, height: HEIGHT, flexDirection: 'row', gap: space.sm },
  back: { position: 'absolute', left: 0, top: 0 },
  circle: {
    width: HEIGHT,
    height: HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
  },
  input: { ...type.body, flex: 1, height: HEIGHT, padding: 0, lineHeight: undefined, fontSize: 17 },
  clear: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
});
