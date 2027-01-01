import { BottomSheetProvider } from '@swmansion/react-native-bottom-sheet';
import { useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';

import { BootProvider } from '@/boot';
import { TabBarVeil } from '@/boot/tab-bar-veil';
import { KeyboardProvider } from '@/components/keyboard-provider';
import { ReadingCard } from '@/components/reading-card';
import { UndoToast } from '@/components/undo-toast';
import { startReading } from '@/details';
import { prepareHaptics } from '@/haptics';
import { useFullScreen } from '@/hooks/use-full-screen';
import { startReminders } from '@/reminders';
import { store, useAppSelector } from '@/store';
import { startSync } from '@/sync';
import { useColors, useIsDark } from '@/theme';
import { searchShown } from '@/utils/open-search';

export default function RootLayout() {
  const router = useRouter();

  useEffect(startReading, []);
  useEffect(startSync, []);
  useEffect(() => startReminders(router), [router]);
  useEffect(prepareHaptics, []);

  return (
    <Provider store={store}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardProvider>
          <Navigation />
        </KeyboardProvider>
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
        <BootProvider>
          <Tabs />
          <ReadingCard />
          <UndoToast />
          {Platform.OS === 'ios' && <TabBarVeil />}
        </BootProvider>
      </BottomSheetProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

/** Tells the search bar Android draws when it can open the keyboard. iOS does this itself. */
const searchEvents = Platform.select({
  android: {
    onDidAppear: () => searchShown(true),
    onWillDisappear: () => searchShown(false),
  },
});

function Tabs() {
  const colors = useColors();
  const fullScreen = useFullScreen();

  return (
    <NativeTabs
      // iOS draws its floating glass bar. Android's cannot float, so screens there draw `TabBar`.
      hidden={Platform.OS === 'android' || fullScreen}
      tintColor={colors.ink}
      labelStyle={{ fontFamily: 'Archivo-SemiBold' }}>
      <NativeTabs.Trigger name="(home)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(recent)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} />
        <NativeTabs.Trigger.Label>Recent</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(settings)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="slider.horizontal.3" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger
        name="(search)"
        disableAutomaticContentInsets
        role="search"
        unstable_nativeProps={searchEvents}>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" />
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
