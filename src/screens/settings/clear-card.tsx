import { Alert, Pressable } from 'react-native';

import { AppText } from '@/components/app-text';
import { haptics } from '@/haptics';
import { useAppSelector } from '@/store';
import { selectDocuments } from '@/store/selectors';
import { deleteEverything } from '@/sync';
import { cloudName } from '@/sync/cloud';
import { countLabel } from '@/utils/format';

import { Card } from './card';

export function ClearCard() {
  const count = useAppSelector((state) => selectDocuments(state).length);
  const syncing = useAppSelector((state) => state.sync.on);
  const what = count === 0 ? 'Your folders' : `${countLabel(count, 'file')} and your folders`;

  const clear = (everywhere: boolean) => {
    deleteEverything(everywhere);
    haptics.removed();
  };
  const confirm = () =>
    Alert.alert(
      'Delete everything?',
      syncing
        ? `“Only here” deletes ${lowerFirst(what)} from this phone and turns sync off. “Everywhere” also deletes them from ${cloudName} and your other phones. This cannot be undone.`
        : `${what} will be deleted from this phone. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        ...(syncing
          ? [
              { text: 'Only here', onPress: () => clear(false) },
              {
                text: 'Everywhere',
                style: 'destructive' as const,
                onPress: () => clear(true),
              },
            ]
          : [
              {
                text: 'Delete everything',
                style: 'destructive' as const,
                onPress: () => clear(false),
              },
            ]),
      ]
    );

  return (
    <Pressable accessibilityRole="button" onPress={confirm}>
      <Card>
        <AppText variant="rowName" tone="danger">
          Delete everything
        </AppText>
      </Card>
    </Pressable>
  );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
