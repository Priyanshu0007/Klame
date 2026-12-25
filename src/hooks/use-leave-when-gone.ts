import { useIsFocused, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { motion } from '@/theme';

/**
 * Goes back when what this screen shows was deleted on another phone. Waits for as long as going back
 * takes, so that a screen that deleted it itself has left already.
 */
export function useLeaveWhenGone(gone: boolean) {
  const focused = useIsFocused();
  const router = useRouter();

  useEffect(() => {
    if (!gone || !focused) return;
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
    }, motion.page + 80);
    return () => clearTimeout(timer);
  }, [gone, focused, router]);
}
