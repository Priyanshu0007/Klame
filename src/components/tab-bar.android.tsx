import { useNavigation } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { floatingBar, holdTransition, radius, space } from '@/theme';
import { openSearch } from '@/utils/open-search';

import { searchTab, TabIcon, useFloatingSurface } from './floating-tabs';
import { PressScale } from './press-scale';
import { useSharedTag, useTab } from './shared-screen';
import { SlidingTabs } from './sliding-tabs';

/**
 * The floating tab bar, laid out like the one iOS draws: the tabs in a pill, and Search in a circle
 * of its own. Android's own bar can only be a full-width strip, so it stays hidden and each screen
 * draws this one, except Search, which has its field there. It is a shared view because a folder
 * opens in a layer above every screen: sharing puts the bar in that layer too, so it stays still
 * and in front.
 */
export function TabBar() {
  const surface = useFloatingSurface();
  const insets = useSafeAreaInsets();
  const current = useTab();
  const tag = useSharedTag('tab-bar', 'bar');
  const navigation = useNavigation();

  if (current === searchTab.name) return null;

  const open = (name: string) => {
    if (name !== current) navigation.getParent()?.navigate(name);
    // The tab that is already open goes back to its first screen.
    // `canGoBack` would also be true when only the tabs can go back.
    else if (navigation.getState()?.index) navigation.dispatch(StackActions.popToTop());
  };

  return (
    <Animated.View
      sharedTransitionTag={tag}
      sharedTransitionStyle={holdTransition}
      accessibilityRole="tablist"
      // The gap between the two parts belongs to the screen behind.
      pointerEvents="box-none"
      style={[styles.bar, { bottom: insets.bottom + floatingBar.gap }]}>
      <SlidingTabs current={current} onOpen={open} />
      <PressScale
        accessibilityRole="tab"
        accessibilityLabel={searchTab.label}
        accessibilityState={{ selected: false }}
        onPress={() => {
          open(searchTab.name);
          openSearch(current);
        }}
        style={[styles.circle, surface]}>
        <TabIcon tab={searchTab} size={30} />
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.xl,
    right: space.xl,
    height: floatingBar.height,
    flexDirection: 'row',
    gap: space.sm,
  },
  circle: {
    width: floatingBar.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
});
