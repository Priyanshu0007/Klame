import type { ReactNode } from 'react';
import type { StyleProp, TextProps, TextStyle } from 'react-native';
import { Text } from 'react-native';

import { folderInk, type, useColors, type Palette } from '@/theme';

type Tone = 'ink' | 'inkSecondary' | 'danger' | 'onAction' | 'onFolder';

type Props = Omit<TextProps, 'style'> & {
  variant?: keyof typeof type;
  tone?: Tone;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

export function AppText({ variant = 'body', tone = 'ink', style, ...props }: Props) {
  const colors = useColors();
  return <Text {...props} style={[type[variant], { color: toneColor(tone, colors) }, style]} />;
}

function toneColor(tone: Tone, colors: Palette) {
  return tone === 'onFolder' ? folderInk : colors[tone];
}
