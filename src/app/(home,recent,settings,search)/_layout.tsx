import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { SharedScreen, TabProvider } from '@/components/shared-screen';
import { useColors } from '@/theme';

/** One stack per tab. Documents open in the tab they were tapped in. */
export default function TabStack({ segment }: { segment: string }) {
  const colors = useColors();
  return (
    <TabProvider value={segment}>
      <Stack
        screenLayout={({ children }) => <SharedScreen>{children}</SharedScreen>}
        screenOptions={{
          headerShown: false,
          // The folder or page carries the movement, so the screens themselves only fade.
          animation: 'fade',
          animationDuration: 220,
          // Without this, iOS ignores the edge swipe on screens with their own animation.
          animationMatchesGesture: true,
          // Only the edge goes back. The full screen version takes drags in any direction, so a page
          // could no longer be pulled down.
          fullScreenGestureEnabled: false,
          scrollEdgeEffects: { top: 'hidden', bottom: 'soft', left: 'hidden', right: 'hidden' },
          contentStyle: { backgroundColor: colors.ground },
        }}>
        {segment === '(search)' && (
          <Stack.Screen
            name="search"
            options={{
              // iOS puts its search bar in the header; Android's screen has its own field.
              headerShown: Platform.OS === 'ios',
              title: 'Search',
              headerTransparent: false,
            }}
          />
        )}
      </Stack>
    </TabProvider>
  );
}
