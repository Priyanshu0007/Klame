import { useNavigation } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { floatingBar, holdTransition, radius, space, touchSize, useColors } from '@/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { PressScale } from './press-scale';
import { useSharedTag, useTab } from './shared-screen';

const tabs = [
  { name: '(home)', label: 'Home', icon: 'folder' },
  { name: '(recent)', label: 'Recent', icon: 'recent' },
  { name: '(settings)', label: 'Settings', icon: 'settings' },
  { name: '(search)', label: 'Search', icon: 'search' },
] as const satisfies { name: string; label: string; icon: IconName }[];

/**
 * The floating tab bar. Android's own bar can only be a full-width strip, so it stays hidden and
 * each screen draws this one. It is a shared view because a folder opens in a layer above every
 * screen: sharing puts the bar in that layer too, so it stays still and in front.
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

  return (
    <Animated.View
      sharedTransitionTag={tag}
      sharedTransitionStyle={holdTransition}
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          bottom: insets.bottom + floatingBar.gap,
          backgroundColor: colors.panel,
          // The outline is for dark mode, where a shadow does not show.
          boxShadow: `0 0 0 1px ${colors.line}, 0 6px 24px rgba(10, 13, 17, 0.18)`,
        },
      ]}>
      {tabs.map(({ name, label, icon }) => {
        const selected = name === current;
        return (
          <PressScale
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => open(name)}
            style={[styles.tab, selected && { backgroundColor: colors.line }]}>
            <Icon name={icon} color={selected ? colors.ink : colors.inkSecondary} />
            <AppText
              variant="tab"
              tone={selected ? 'ink' : 'inkSecondary'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}>
              {label}
            </AppText>
          </PressScale>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    height: floatingBar.height,
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.round,
  },
  tab: {
    flex: 1,
    minHeight: touchSize,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.round,
  },
});
