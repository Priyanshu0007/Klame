import { useEffect, useRef, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PermissionState } from 'react-native-vision-camera';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { motion, space } from '@/theme';

import { barHeight } from './layout';

type Props = { permission: PermissionState; onChooseFiles: () => void };

/**
 * Shown until the camera may be used. The system asks once this has appeared, so the question comes
 * up over the reason for it.
 */
export function CameraAccess({ permission, onChooseFiles }: Props) {
  const { status, canRequestPermission, requestPermission } = permission;
  const asked = useRef(false);

  useEffect(() => {
    if (!canRequestPermission || asked.current) return;
    const timer = setTimeout(() => {
      asked.current = true;
      void requestPermission();
    }, motion.page);
    return () => clearTimeout(timer);
  }, [canRequestPermission, requestPermission]);

  if (status === 'restricted') {
    return (
      <Message
        title="The camera is turned off on this phone"
        text="A parent, school or company has turned it off. You can still add files.">
        <Button title="Choose files instead" onPress={onChooseFiles} />
      </Message>
    );
  }
  return (
    <Message
      title="Scan with your camera"
      text={
        canRequestPermission
          ? 'Klame finds the edges of your papers and straightens them. Your pictures stay on this phone.'
          : 'Klame may not use the camera yet. In Settings, turn on Camera for Klame, then come back.'
      }>
      {canRequestPermission ? (
        <Button title="Allow camera" onPress={() => void requestPermission()} />
      ) : (
        <Button title="Open Settings" onPress={() => void Linking.openSettings()} />
      )}
      <Button title="Choose files instead" variant="quiet" onPress={onChooseFiles} />
    </Message>
  );
}

/** For a phone whose camera is missing or broken. */
export function NoCamera({ onChooseFiles }: Pick<Props, 'onChooseFiles'>) {
  return (
    <Message title="No camera found" text="Klame could not find a camera on this phone. You can still add files.">
      <Button title="Choose files" onPress={onChooseFiles} />
    </Message>
  );
}

type MessageProps = { title: string; text: string; children: ReactNode };

/** The words are at the top and the buttons at the bottom, so the system's question covers neither. */
export function Message({ title, text, children }: MessageProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.message,
        { paddingTop: insets.top + barHeight + space.xxl, paddingBottom: insets.bottom + space.xl },
      ]}>
      <View style={styles.words}>
        <AppText variant="documentTitle" accessibilityRole="header" style={styles.centered}>
          {title}
        </AppText>
        <AppText tone="inkSecondary" style={styles.centered}>
          {text}
        </AppText>
      </View>
      <View style={styles.buttons}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { flex: 1, justifyContent: 'space-between', paddingHorizontal: space.xl },
  words: { gap: space.md },
  centered: { textAlign: 'center' },
  buttons: { gap: space.md },
});
