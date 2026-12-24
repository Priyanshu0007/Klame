import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { SharedScreen, TabProvider } from '@/components/shared-screen';
import { TabBar } from '@/components/tab-bar';
import { useColors } from '@/theme';

/** One stack per tab. Documents open in the tab they were tapped in. */
export default function TabStack({ segment }: { segment: string }) {
  const colors = useColors();
  return (
    <TabProvider value={segment}>
      <Stack
        screenLayout={({ children, route }) => (
          <SharedScreen>
            {children}
            {/* A document and the camera get the whole screen. */}
            {!/^(document|scan)/.test(route.name) && <TabBar />}
          </SharedScreen>
        )}
        screenOptions={{
          headerShown: false,
          // The folder or page carries the movement, so the screens themselves only fade.
          animation: 'fade',
          animationDuration: 220,
          // Screens that can go back use `EdgeSwipe`.
          gestureEnabled: false,
          scrollEdgeEffects: { top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' },
          contentStyle: { backgroundColor: colors.ground },
        }}>
        {segment !== '(settings)' && (
          // It has the document's own colour behind it, which a fade would let the light through.
          <Stack.Screen name="document/read/[id]" options={{ animation: 'none' }} />
        )}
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
