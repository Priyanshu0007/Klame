import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { floatingBar, space } from '@/theme';

/** iOS does not tell apps where its glass bar is. This is a little more than it needs. */
const GLASS_BAR = 56;

/** Where the floating tab bar is, measured up from the bottom of the screen. */
export function useTabBar() {
  const insets = useSafeAreaInsets();
  const top =
    insets.bottom + (Platform.OS === 'ios' ? GLASS_BAR : floatingBar.gap + floatingBar.height);
  return {
    /** The top edge of the bar. */
    top,
    /** Room to leave after the end of a list, so its last row scrolls clear of the bar. */
    listEnd: top + space.lg,
  };
}
