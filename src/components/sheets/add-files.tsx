import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { SheetRow } from '@/components/sheet-row';
import { importDocuments, type PickedFile } from '@/files/import-documents';
import { pickFiles, previewPicked } from '@/files/pick-files';
import { clearTemporaryCopies, importDeps } from '@/files/vault-files';
import { useAppDispatch, useAppStore } from '@/store';
import { selectDocuments, selectFolder, selectLikelyFolder } from '@/store/selectors';
import { documentsAdded } from '@/store/vault-slice';
import { space } from '@/theme';

import { ChooseFolder, FAN_SIZE } from './choose-folder';
import { FolderEditor } from './folder-editor';

type Step = 'closed' | 'source' | 'choose' | 'new-folder' | 'failed';

type Options = {
  /** Where the files go. Asks for a folder when missing. */
  into?: string;
  onAdded?: () => void;
};

/**
 * Adds files from the camera or from the phone. Render `sheets` once in the screen and call
 * `addFiles` from its buttons, or `chooseFiles` to go straight to the phone's files.
 */
export function useAddFiles({ into, onAdded }: Options = {}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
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
    if (result.failed.length === 0) onAdded?.();
  };

  const chooseFiles = async () => {
    if (importing) return;
    setStep('closed');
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
    if (into) {
      await runImport(files, into);
      return;
    }
    setPicked(files);
    setPreviews([]);
    setFolderId(selectLikelyFolder(store.getState())?.id ?? '');
    setStep('choose');
    setPreviews(await Promise.all(files.slice(0, FAN_SIZE).map(previewPicked)));
  };

  const scan = () => {
    setStep('closed');
    router.navigate({ pathname: '/(home)/scan', params: into ? { into } : {} });
  };

  const addFiles = () => {
    if (!importing) setStep('source');
  };

  const close = () => {
    if (!importing) setStep('closed');
  };

  const sheets = (
    <>
      <Sheet
        open={step === 'source'}
        onClose={close}
        title={`Add to ${(into && selectFolder(store.getState(), into)?.name) || 'Klame'}`}>
        <SheetRow title="Scan with camera" icon="camera" onPress={scan} />
        <SheetRow title="Choose files" icon="file" onPress={() => void chooseFiles()} />
      </Sheet>
      <Sheet open={step === 'choose'} onClose={close}>
        <ChooseFolder
          count={picked.length}
          previews={previews}
          folderId={folderId}
          saving={importing}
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

  return { addFiles, chooseFiles, importing, sheets };
}

const styles = StyleSheet.create({
  failed: { gap: space.md },
  centered: { textAlign: 'center' },
});
