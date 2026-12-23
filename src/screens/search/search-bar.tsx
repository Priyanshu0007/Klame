import { Stack } from 'expo-router';

export type SearchBarProps = { value: string; onChangeText: (text: string) => void };

/** The system search bar in the navigation header. */
export function SearchBar({ onChangeText }: SearchBarProps) {
  return (
    <Stack.SearchBar
      placeholder="File or folder name"
      autoCapitalize="none"
      hideWhenScrolling={false}
      onChangeText={(event) => onChangeText(event.nativeEvent.text)}
      onCancelButtonPress={() => onChangeText('')}
    />
  );
}
