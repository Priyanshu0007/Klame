import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

export const watchApp = (onChange: () => void) => {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
};

/** False while the app is in the background or behind a system screen. */
export const useAppActive = () => useSyncExternalStore(watchApp, () => AppState.currentState === 'active');
