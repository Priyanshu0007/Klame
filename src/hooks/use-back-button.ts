import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

/** Replaces what Android's Back button and gesture do while this screen is in front. */
export function useBackButton(onBack: () => void, enabled = true) {
  const focused = useIsFocused();
  const back = useEffectEvent(onBack);

  useEffect(() => {
    if (!focused || !enabled) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [focused, enabled]);
}
