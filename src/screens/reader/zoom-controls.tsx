import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icon';
import { MAX_SCALE } from '@/components/page/zoom';
import { PressScale } from '@/components/press-scale';
import { folderInk, paper, radius, touchSize } from '@/theme';

type Props = {
  scale: SharedValue<number>;
  onStep: (direction: 1 | -1) => void;
  onFit: () => void;
};

/** Zoom out, the zoom now, and zoom in. The page can be pinched too, but not by everyone. */
export function ZoomControls({ scale, onStep, onFit }: Props) {
  const [percent, setPercent] = useState(100);

  // Whole tens, so a pinch does not render this on every frame.
  useAnimatedReaction(
    () => Math.max(100, Math.round(scale.get() * 10) * 10),
    (now, before) => {
      if (now !== before) scheduleOnRN(setPercent, now);
    }
  );

  const button = (icon: IconName, label: string, disabled: boolean, onPress: () => void) => (
    <PressScale
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.button}>
      <Icon name={icon} color={paper} />
    </PressScale>
  );

  return (
    <View style={styles.pill}>
      {button('remove', 'Zoom out', percent <= 100, () => onStep(-1))}
      <PressScale
        accessibilityLabel={`Zoom ${percent} percent`}
        accessibilityHint="Shows the full width of the page"
        accessibilityLiveRegion="polite"
        onPress={onFit}
        style={styles.percent}>
        <AppText
          variant="button"
          maxFontSizeMultiplier={1.3}
          style={[styles.number, { color: paper }]}>
          {percent}%
        </AppText>
      </PressScale>
      {button('add', 'Zoom in', percent >= MAX_SCALE * 100, () => onStep(1))}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.round,
    // Ink in both modes, because it lies on white paper. The outline is for a dark background.
    backgroundColor: folderInk,
    boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.16), 0 6px 24px rgba(10, 13, 17, 0.24)',
  },
  button: { width: 60, height: 56, alignItems: 'center', justifyContent: 'center' },
  percent: { minWidth: 64, minHeight: touchSize, alignItems: 'center', justifyContent: 'center' },
  number: { fontVariant: ['tabular-nums'] },
});
