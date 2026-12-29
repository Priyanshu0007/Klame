import { usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { useAppSelector } from '@/store';
import { bootEasing, motion } from '@/theme';

import { whenSteady } from './when-steady';

SplashScreen.preventAutoHideAsync();

type Boot = {
  /** From the splash screen until everything on Home is in its place. */
  arriving: boolean;
  /** From 0, exactly the splash screen, to 1, Home at rest. Everything that arrives follows it. */
  progress: SharedValue<number>;
  /** Home looks like the splash screen now, so it can take over. */
  start: () => void;
};

const BootContext = createContext<Boot | null>(null);

function hideSplash(fade: number) {
  SplashScreen.setOptions({ fade: fade > 0, duration: fade });
  SplashScreen.hide();
}

export function useBoot() {
  const boot = use(BootContext);
  if (!boot) throw new Error('useBoot needs a BootProvider above it.');
  return boot;
}

/**
 * Turns the folder on the splash screen into the first folder on Home. When there is no such folder
 * to turn into, or people asked for less motion, the splash screen only fades.
 */
export function BootProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  // A link can open the app on another screen.
  const onHome = usePathname() === '/';
  const hasFolders = useAppSelector((state) => state.vault.folders.length > 0);
  const [arriving, setArriving] = useState(onHome && hasFolders && !reducedMotion);
  const progress = useSharedValue(arriving ? 0 : 1);
  const started = useRef(false);

  const start = () => {
    if (started.current) return;
    started.current = true;
    // Home looks the same, so there is nothing to fade.
    hideSplash(0);
    const land = () => setArriving(false);
    scheduleOnUI(() => {
      'worklet';
      whenSteady(() => {
        const how = { duration: motion.boot, easing: bootEasing };
        progress.set(withTiming(1, how, () => scheduleOnRN(land)));
      });
    });
  };

  useEffect(() => {
    if (!arriving) hideSplash(motion.settle);
    // Only how the app starts matters here.
  }, []);

  return <BootContext value={{ arriving, progress, start }}>{children}</BootContext>;
}
