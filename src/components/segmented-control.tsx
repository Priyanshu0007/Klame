import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppText } from '@/components/app-text';
import { haptics } from '@/haptics';
import { pageCurve, radius, useColors } from '@/theme';

type Props<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** What it lies on, so that its own background shows. */
  on?: 'panel' | 'ground';
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  on = 'panel',
}: Props<T>) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const segment = width / options.length;
  const selected = options.findIndex((option) => option.value === value);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: on === 'panel' ? colors.ground : colors.panel }]}>
      <View style={styles.inner} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Animated.View
          style={[
            styles.thumb,
            {
              width: segment,
              backgroundColor: colors.action,
              transform: [{ translateX: selected * segment }],
              transitionProperty: 'transform',
              transitionDuration: 220,
              transitionTimingFunction: pageCurve,
            },
          ]}
        />
        {options.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: option.value === value }}
            onPress={() => {
              if (option.value !== value) haptics.tick();
              onChange(option.value);
            }}
            style={styles.option}>
            <AppText
              variant="label"
              tone={option.value === value ? 'onAction' : 'inkSecondary'}
              maxFontSizeMultiplier={1.4}>
              {option.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: radius.round, padding: 4 },
  inner: { flexDirection: 'row' },
  thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.round },
  option: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
});
