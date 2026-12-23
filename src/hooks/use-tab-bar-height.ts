import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The part of the screen Android's solid tab bar covers. Screens end above it, so that nothing that
 * moves between them passes over the bar. On iOS the bar is glass and content runs under it.
 */
export function useSolidTabBarHeight() {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'android' ? insets.bottom + 80 : 0;
}
