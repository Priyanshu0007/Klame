import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

type Props = {
  title: string;
  message?: string;
  action?: { title: string; onPress: () => void };
};

export function EmptyState({ title, message, action }: Props) {
  return (
    <View style={styles.container}>
      <AppText variant="folderName" style={styles.text}>
        {title}
      </AppText>
      {message && (
        <AppText tone="inkSecondary" style={styles.text}>
          {message}
        </AppText>
      )}
      {action && (
        <View style={styles.action}>
          <Button title={action.title} icon="add" onPress={action.onPress} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: space.sm, paddingVertical: 56, paddingHorizontal: space.xxl },
  text: { textAlign: 'center' },
  action: { marginTop: space.lg },
});
