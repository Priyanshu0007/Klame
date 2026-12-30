import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type Props = {
  index: number;
  scrimAccessibilityLabel: string;
  onCloseRequest: () => void;
  children: ReactNode;
};

/** Stands in for the native bottom sheet. As in the real one, a press next to the sheet closes it. */
export const ModalBottomSheet = ({ index, scrimAccessibilityLabel, onCloseRequest, children }: Props) =>
  index ? (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={scrimAccessibilityLabel}
        onPress={onCloseRequest}
      />
      {children}
    </View>
  ) : null;

export const BottomSheetProvider = ({ children }: { children: ReactNode }) => children;
