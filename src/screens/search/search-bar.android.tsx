import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { space, type, useColors, useIsDark } from '@/theme';

import type { SearchBarProps } from './search-bar';

/** Android's header hides the field behind an icon, so this one is always in view. */
export function SearchBar({ value, onChangeText }: SearchBarProps) {
  const colors = useColors();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const clear = () => {
    onChangeText('');
    input.current?.focus();
  };

  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + space.md, backgroundColor: colors.ground },
      ]}>
      <AppText variant="screenTitle" accessibilityRole="header" maxFontSizeMultiplier={1.4}>
        Search
      </AppText>
      <View style={[styles.field, { backgroundColor: colors.panel }]}>
        <TextInput
          ref={input}
          accessibilityLabel="File or folder name"
          placeholder="File or folder name"
          placeholderTextColor={colors.inkSecondary}
          value={value}
          onChangeText={onChangeText}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          keyboardAppearance={isDark ? 'dark' : 'light'}
          selectionColor={colors.inkSecondary}
          style={[styles.input, { color: colors.ink }]}
        />
        {value !== '' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear"
            onPress={clear}
            style={styles.clear}>
            <Icon name="close" color={colors.inkSecondary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.lg },
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, overflow: 'hidden' },
  input: {
    ...type.body,
    flex: 1,
    lineHeight: undefined,
    fontSize: 17,
    minHeight: 54,
    paddingHorizontal: space.lg,
  },
  clear: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
});
