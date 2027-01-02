import { StyleSheet, View } from 'react-native';

import { useFullScreen } from '@/hooks/use-full-screen';
import { useAppDispatch, useAppSelector } from '@/store';
import { undoEnded, type RemovedFolder } from '@/store/undo-slice';
import { folderRestored } from '@/store/vault-slice';
import { folderColors, radius, space } from '@/theme';
import { countLabel } from '@/utils/format';

import { AppText } from './app-text';
import { FolderMark } from './folder-mark';
import { PressScale } from './press-scale';
import { Toast, ToastPlace, toastInk, useToastTime } from './toast';

/** How long a deletion can be undone. */
const SHOWN = 6000;

/** Offers to bring back the folder that was just deleted, for a few seconds, above the tab bar. */
export function UndoToast() {
  const removed = useAppSelector((state) => state.undo.folder);
  const dispatch = useAppDispatch();
  // A document and the camera have their own buttons where this would be.
  const fullScreen = useFullScreen();

  useToastTime(removed, removed && `${titleOf(removed)}. You can undo this.`, SHOWN, undoEnded);

  return (
    <ToastPlace>
      {removed && !fullScreen && (
        <Toast key={removed.folder.id}>
          <View style={styles.row}>
            <FolderMark color={removed.folder.color} size={32} />
            <View style={styles.text}>
              <AppText variant="label" maxFontSizeMultiplier={1.4} style={styles.title}>
                {titleOf(removed)}
              </AppText>
              <AppText variant="meta" numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.name}>
                {removed.folder.name}
              </AppText>
            </View>
            <PressScale
              accessibilityLabel="Undo"
              accessibilityHint={`Brings back ${removed.folder.name}`}
              hitSlop={space.sm}
              onPress={() => dispatch(folderRestored(removed))}
              style={[styles.undo, { backgroundColor: folderColors[removed.folder.color].front }]}>
              <AppText variant="label" tone="onFolder" maxFontSizeMultiplier={1.4}>
                Undo
              </AppText>
            </PressScale>
          </View>
        </Toast>
      )}
    </ToastPlace>
  );
}

const titleOf = ({ documents, movedTo }: RemovedFolder) =>
  documents.length === 0 || movedTo
    ? 'Folder deleted'
    : `Folder and ${countLabel(documents.length, 'file')} deleted`;

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.md,
  },
  text: { flex: 1 },
  title: { color: toastInk.title },
  name: { color: toastInk.note },
  undo: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.round,
  },
});
