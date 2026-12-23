import { StyleSheet, TextInput } from 'react-native';

import { space, type, useColors, useIsDark } from '@/theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
};

export function NameField({ label, value, onChangeText, onSubmit }: Props) {
  const colors = useColors();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={colors.inkSecondary}
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      autoFocus
      selectTextOnFocus
      maxLength={120}
      returnKeyType="done"
      clearButtonMode="while-editing"
      keyboardAppearance={useIsDark() ? 'dark' : 'light'}
      selectionColor={colors.inkSecondary}
      style={[styles.field, { backgroundColor: colors.ground, color: colors.ink }]}
    />
  );
}

const styles = StyleSheet.create({
  // A line height on iOS text fields pushes the text off centre.
  field: {
    ...type.body,
    lineHeight: undefined,
    fontSize: 17,
    minHeight: 54,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingHorizontal: space.lg,
  },
});
