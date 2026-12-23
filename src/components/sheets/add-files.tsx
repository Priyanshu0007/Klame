import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FolderList } from '@/components/folder-list';
import { PagePreview } from '@/components/page-image';
import { Sheet } from '@/components/sheet';
import { importDocuments, type PickedFile } from '@/files/import-documents';
import { pickFiles, previewPicked } from '@/files/pick-files';
import { clearTemporaryCopies, importDeps } from '@/files/vault-files';
import { useAppDispatch, useAppSelector, useAppStore } from '@/store';
import { selectDocuments, selectFolders } from '@/store/selectors';
import { documentsAdded } from '@/store/vault-slice';
import { space } from '@/theme';
import { countLabel } from '@/utils/format';

import { FolderEditor } from './folder-editor';

const FAN_SIZE = 3;

type Step = 'closed' | 'choose' | 'new-folder' | 'failed';

/**
 * Picks files and imports them. Asks for a folder first, unless `intoFolder` says where they go.
 * Render `sheets` once in the screen and call `addFiles` from its buttons.
 */
export function useAddFiles(intoFolder?: string) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const [step, setStep] = useState<Step>('closed');
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const [previews, setPreviews] = useState<(string | null)[]>([]);
  const [folderId, setFolderId] = useState('');
  const [importing, setImporting] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);

  const runImport = async (files: PickedFile[], target: string) => {
    setImporting(true);
    const existing = selectDocuments(store.getState())
      .filter((d) => d.folderId === target)
      .map((d) => d.name);
    const result = await importDocuments(files, target, existing, importDeps);
    if (result.added.length > 0) dispatch(documentsAdded(result.added));
    setImporting(false);
    clearTemporaryCopies();
    setFailed(result.failed);
    setStep(result.failed.length > 0 ? 'failed' : 'closed');
    void notificationAsync(
      result.failed.length > 0 ? NotificationFeedbackType.Error : NotificationFeedbackType.Success
    );
  };

  const addFiles = async () => {
    if (importing) return;
    let files: PickedFile[];
    try {
      files = await pickFiles();
    } catch (error) {
      // A second tap while the picker is opening needs no message.
      if ((error as { code?: string }).code !== 'ERR_PICKING_IN_PROGRESS') {
        Alert.alert(
          'Could not open the files',
          'If they are stored online, check your connection. Also check that this phone has free space, then try again.'
        );
      }
      return;
    }
    if (files.length === 0) return;
    if (intoFolder) {
      await runImport(files, intoFolder);
      return;
    }
    const state = store.getState();
    const lastUsed = selectDocuments(state).at(-1)?.folderId;
    setPicked(files);
    setPreviews([]);
    setFolderId(lastUsed ?? selectFolders(state)[0]?.id ?? '');
    setStep('choose');
    setPreviews(await Promise.all(files.slice(0, FAN_SIZE).map(previewPicked)));
  };

  const close = () => {
    if (!importing) setStep('closed');
  };

  const sheets = (
    <>
      <Sheet open={step === 'choose'} onClose={close}>
        <ChooseFolder
          count={picked.length}
          previews={previews}
          folderId={folderId}
          importing={importing}
          onSelect={(id) => {
            setFolderId(id);
            void impactAsync(ImpactFeedbackStyle.Light);
          }}
          onNewFolder={() => setStep('new-folder')}
          onConfirm={() => void runImport(picked, folderId)}
        />
      </Sheet>
      <FolderEditor
        open={step === 'new-folder'}
        onClose={() => setStep('choose')}
        onCreated={setFolderId}
      />
      <Sheet
        open={step === 'failed'}
        onClose={close}
        title={failed.length === 1 ? 'One file was not added' : `${failed.length} files were not added`}>
        <View style={styles.failed}>
          <AppText tone="inkSecondary" style={styles.centered}>
            They could not be copied to this phone. Check that there is free space, then add them again.
          </AppText>
          {failed.slice(0, 6).map((name, index) => (
            <AppText key={index} variant="rowName" numberOfLines={1} style={styles.centered}>
              {name}
            </AppText>
          ))}
          {failed.length > 6 && (
            <AppText tone="inkSecondary" style={styles.centered}>
              and {failed.length - 6} more
            </AppText>
          )}
          <Button title="Done" onPress={close} />
        </View>
      </Sheet>
    </>
  );

  return { addFiles, importing, sheets };
}

type ChooseFolderProps = {
  count: number;
  previews: (string | null)[];
  folderId: string;
  importing: boolean;
  onSelect: (id: string) => void;
  onNewFolder: () => void;
  onConfirm: () => void;
};

function ChooseFolder(props: ChooseFolderProps) {
  const { count, previews, folderId, importing, onSelect, onNewFolder, onConfirm } = props;
  const folder = useAppSelector((state) => selectFolders(state).find((f) => f.id === folderId));
  const fan = Math.min(count, FAN_SIZE);

  return (
    <>
      <View style={styles.fan} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: fan }, (_, index) => {
          const offset = index - (fan - 1) / 2;
          return (
            <View
              key={index}
              style={[
                styles.fanPage,
                {
                  transform: [
                    { translateX: offset * 40 },
                    { translateY: Math.abs(offset) * 8 },
                    { rotate: `${offset * 9}deg` },
                  ],
                },
              ]}>
              <PagePreview uri={previews[index] ?? null} style={StyleSheet.absoluteFill} />
            </View>
          );
        })}
      </View>
      <AppText variant="folderName" accessibilityRole="header" style={styles.question}>
        {count === 1 ? 'Where does this go?' : `Where do these ${count} go?`}
      </AppText>
      <FolderList selected={folderId} onSelect={onSelect} onNewFolder={onNewFolder} />
      <View style={styles.confirm}>
        <Button
          title={folder ? `Add ${countLabel(count, 'file')} to ${folder.name}` : 'Choose a folder'}
          disabled={!folder}
          loading={importing}
          onPress={onConfirm}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fan: { height: 122, marginTop: space.lg, alignItems: 'center' },
  fanPage: {
    position: 'absolute',
    width: 78,
    height: 101,
    borderRadius: 4,
    boxShadow: '0 3px 10px rgba(22, 27, 34, 0.18)',
  },
  question: { textAlign: 'center', marginBottom: space.md },
  confirm: { marginTop: space.md },
  failed: { gap: space.md },
  centered: { textAlign: 'center' },
});
