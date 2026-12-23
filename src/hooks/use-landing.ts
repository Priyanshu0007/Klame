import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { motion } from '@/theme';

/**
 * Whether a screen is still moving in or out. iOS moves shared views in a layer above its own tab
 * bar, so they must stay clear of the bar until they land. Android's bar moves in that same layer
 * and needs no help.
 */
export function useLanding() {
  const [moving, setMoving] = useState(Platform.OS === 'ios');

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const landed = setTimeout(() => setMoving(false), motion.page + motion.settle);
    return () => clearTimeout(landed);
  }, []);

  /** Runs `go` once the screen has made room for the tab bar again. */
  const leave = useCallback((go: () => void) => {
    if (Platform.OS !== 'ios') return go();
    setMoving(true);
    requestAnimationFrame(go);
  }, []);

  return { moving, leave };
}
