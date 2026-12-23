import { ActivityIndicator, StyleSheet } from 'react-native';

import { folderInk, radius, space, useColors } from '@/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { PressScale } from './press-scale';

type ButtonProps = {
  title: string;
  icon?: IconName;
  /** `folder` stays dark in both modes, for buttons that sit on a folder colour. */
  variant?: 'action' | 'danger' | 'quiet' | 'folder';
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function Button({ title, icon, variant = 'action', loading, disabled, onPress }: ButtonProps) {
  const colors = useColors();
  const look = {
    action: { background: colors.action, text: colors.onAction },
    folder: { background: folderInk, text: '#FFFFFF' },
    danger: { background: colors.danger, text: colors.panel },
    quiet: { background: colors.ground, text: colors.ink },
  }[variant];

  return (
    <PressScale
      accessibilityLabel={title}
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      disabled={disabled}
      onPress={loading ? undefined : onPress}
      style={[styles.button, { backgroundColor: look.background }]}>
      {loading ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <>
          {icon && <Icon name={icon} color={look.text} size={20} />}
          <AppText variant="button" maxFontSizeMultiplier={1.8} style={{ color: look.text }}>
            {title}
          </AppText>
        </>
      )}
    </PressScale>
  );
}

type RoundButtonProps = {
  icon: IconName;
  label: string;
  /** `glass` is a light wash for folder colours. `folder` stays dark in both modes, for paper. */
  variant?: 'action' | 'panel' | 'glass' | 'folder';
  /** Icon colour on `glass`, which has no colour of its own. */
  color?: string;
  size?: number;
  onPress: () => void;
};

export function RoundButton({
  icon,
  label,
  variant = 'action',
  color = folderInk,
  size = 48,
  onPress,
}: RoundButtonProps) {
  const colors = useColors();
  const look = {
    action: { background: colors.action, icon: colors.onAction },
    panel: { background: colors.panel, icon: colors.ink },
    folder: { background: folderInk, icon: '#FFFFFF' },
    glass: {
      background: color === folderInk ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.14)',
      icon: color,
    },
  }[variant];

  return (
    <PressScale
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.round, { width: size, height: size, backgroundColor: look.background }]}>
      <Icon name={icon} color={look.icon} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.round,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  round: { borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
});
