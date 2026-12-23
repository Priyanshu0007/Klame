import { useNavigation } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { floatingBar, holdTransition, radius, space, touchSize, useColors } from '@/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { PressScale } from './press-scale';
import { useSharedTag, useTab } from './shared-screen';

type Tab = {
  name: string;
  label: string;
  icon: IconName;
  /** The filled icon for the open tab. The font for these would add 1.5 MB. */
  filled?: string;
};

const tabs: Tab[] = [
  {
    name: '(home)',
    label: 'Home',
    icon: 'folder',
    filled: 'M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8z',
  },
  {
    name: '(recent)',
    label: 'Recent',
    icon: 'recent',
    filled: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM15.3 16.71 11 12.41V7h2v4.59l3.71 3.71z',
  },
  { name: '(settings)', label: 'Settings', icon: 'settings' },
];
const search: Tab = { name: '(search)', label: 'Search', icon: 'search' };

/** Material symbols have wide margins, so these look the same size as the ones on iOS. */
const ICON_SIZE = 26;
const SEARCH_ICON_SIZE = 30;

/**
 * The floating tab bar, laid out like the one iOS draws: the tabs in a pill, and Search in a circle
 * of its own. Android's own bar can only be a full-width strip, so it stays hidden and each screen
 * draws this one. It is a shared view because a folder opens in a layer above every screen: sharing
 * puts the bar in that layer too, so it stays still and in front.
 */
export function TabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const current = useTab();
  const tag = useSharedTag('tab-bar', 'bar');
  const navigation = useNavigation();

  const open = (name: string) => {
    if (name !== current) navigation.getParent()?.navigate(name);
    // The tab that is already open goes back to its first screen.
    else if (navigation.canGoBack()) navigation.dispatch(StackActions.popToTop());
  };

  const surface = {
    backgroundColor: colors.panel,
    // The outline is for dark mode, where a shadow does not show.
    boxShadow: `0 0 0 1px ${colors.line}, 0 6px 24px rgba(10, 13, 17, 0.18)`,
  };

  const button = ({ name, label, icon, filled }: Tab, showLabel: boolean) => {
    const selected = name === current;
    return (
      <PressScale
        key={name}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => open(name)}
        style={[styles.tab, selected && { backgroundColor: colors.line }]}>
        {selected && filled ? (
          <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24">
            <Path d={filled} fill={colors.ink} fillRule="evenodd" />
          </Svg>
        ) : (
          <Icon name={icon} color={colors.ink} size={showLabel ? ICON_SIZE : SEARCH_ICON_SIZE} />
        )}
        {showLabel && (
          <AppText variant="tab" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {label}
          </AppText>
        )}
      </PressScale>
    );
  };

  return (
    <Animated.View
      sharedTransitionTag={tag}
      sharedTransitionStyle={holdTransition}
      accessibilityRole="tablist"
      // The gap between the two parts belongs to the screen behind.
      pointerEvents="box-none"
      style={[styles.bar, { bottom: insets.bottom + floatingBar.gap }]}>
      <View style={[styles.pill, surface]}>{tabs.map((tab) => button(tab, true))}</View>
      <View style={[styles.circle, surface]}>{button(search, false)}</View>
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
  pill: { flex: 1, flexDirection: 'row', padding: space.xs, borderRadius: radius.round },
  circle: { width: floatingBar.height, padding: space.xs, borderRadius: radius.round },
  tab: {
    flex: 1,
    minHeight: touchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
  },
});
