import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const subscribe = (onChange: () => void) => {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
};

/** False while the app is in the background or behind a system screen. */
export const useAppActive = () => useSyncExternalStore(subscribe, () => AppState.currentState === 'active');
