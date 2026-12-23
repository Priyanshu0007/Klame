import { BottomSheetProvider } from '@swmansion/react-native-bottom-sheet';
import { useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';

import { store, useAppSelector } from '@/store';
import { useColors, useIsDark } from '@/theme';

export default function RootLayout() {
  return (
    <Provider store={store}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Navigation />
      </GestureHandlerRootView>
    </Provider>
  );
}

function Navigation() {
  const isDark = useIsDark();
  const colors = useColors();
  const theme = useAppSelector((state) => state.settings.theme);
  const base = isDark ? DarkTheme : DefaultTheme;

  useEffect(() => Appearance.setColorScheme(theme === 'system' ? 'auto' : theme), [theme]);

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.ink,
          background: colors.ground,
          card: colors.ground,
          text: colors.ink,
          border: colors.line,
        },
      }}>
      <BottomSheetProvider>
        <Tabs />
      </BottomSheetProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

function Tabs() {
  const colors = useColors();
  // A document gets the whole screen, with its own buttons at the bottom.
  const inDocument = useSegments().some((segment) => segment === 'document');

  return (
    <NativeTabs
      hidden={inDocument}
      tintColor={colors.ink}
      labelStyle={{ fontFamily: 'Archivo-SemiBold' }}
      // iOS draws its glass bar. These are for Android, which would hide most labels.
      {...(Platform.OS === 'android' && {
        labelVisibilityMode: 'labeled',
        backgroundColor: colors.panel,
        indicatorColor: colors.line,
        rippleColor: colors.line,
      })}>
      <NativeTabs.Trigger name="(home)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} md="folder" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(recent)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} md="schedule" />
        <NativeTabs.Trigger.Label>Recent</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(settings)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="slider.horizontal.3" md="tune" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(search)" disableAutomaticContentInsets role="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
