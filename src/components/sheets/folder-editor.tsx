import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FolderList } from '@/components/folder-list';
import { Icon } from '@/components/icon';
import { NameField } from '@/components/name-field';
import { Sheet } from '@/components/sheet';
import { importDeps } from '@/files/vault-files';
import { haptics } from '@/haptics';
import { useAppDispatch, useAppSelector } from '@/store';
import { removeFolder } from '@/store/remove-folder';
import { selectFolderSummaries } from '@/store/selectors';
import type { Folder } from '@/store/types';
import { folderAdded, folderEdited } from '@/store/vault-slice';
import { folderColorNames, folderColors, folderInk, nextFolderColor, space } from '@/theme';
import { countLabel } from '@/utils/format';

type Props = {
  open: boolean;
  /** Edits this folder, or makes a new one when missing. */
  folder?: Folder;
  onClose: () => void;
  onCreated?: (id: string) => void;
  /** Decides when the folder goes, so a screen showing it can leave first. At once when missing. */
  onDelete?: (remove: () => void) => void;
};

export function FolderEditor({ open, folder, onClose, onCreated, onDelete }: Props) {
  const [choosingTarget, setChoosingTarget] = useState(false);
  const dispatch = useAppDispatch();

  const remove = (id: string, moveTo?: string) => {
    onClose();
    haptics.removed();
    const go = () => dispatch(removeFolder(id, moveTo));
    if (onDelete) onDelete(go);
    else go();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={folder ? 'Edit folder' : 'New folder'}>
        <EditorForm
          folder={folder}
          onClose={onClose}
          onCreated={onCreated}
          onRemove={remove}
          onChooseTarget={() => {
            onClose();
            setChoosingTarget(true);
          }}
        />
      </Sheet>
      {folder && (
        <Sheet
          open={choosingTarget}
          onClose={() => setChoosingTarget(false)}
          title="Move the files to">
          <FolderList
            except={folder.id}
            onSelect={(target) => {
              setChoosingTarget(false);
              remove(folder.id, target);
            }}
          />
        </Sheet>
      )}
    </>
  );
}

type FormProps = Pick<Props, 'folder' | 'onClose' | 'onCreated'> & {
  onRemove: (id: string) => void;
  onChooseTarget: () => void;
};

/** Mounted only while the sheet is open, so each opening starts from the saved values. */
function EditorForm({ folder, onClose, onCreated, onRemove, onChooseTarget }: FormProps) {
  const dispatch = useAppDispatch();
  const summaries = useAppSelector(selectFolderSummaries);
  const [name, setName] = useState(folder?.name ?? '');
  const [color, setColor] = useState(
    folder?.color ?? nextFolderColor(summaries.map((s) => s.folder.color))
  );
  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    if (folder) {
      dispatch(folderEdited({ id: folder.id, name: trimmed, color }));
    } else {
      const id = importDeps.createId();
      dispatch(folderAdded({ id, name: trimmed, color, createdAt: Date.now() }));
      onCreated?.(id);
    }
    onClose();
  };

  const confirmDelete = (target: Folder) => {
    const count = summaries.find((s) => s.folder.id === target.id)?.count ?? 0;
    if (count === 0) {
      onRemove(target.id);
      return;
    }
    const files = countLabel(count, 'file');
    Alert.alert(`Delete “${target.name}”?`, `It has ${files} inside.`, [
      ...(summaries.length > 1 ? [{ text: 'Move files, then delete', onPress: onChooseTarget }] : []),
      {
        text: `Delete folder and ${files}`,
        style: 'destructive' as const,
        onPress: () => onRemove(target.id),
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  return (
    <View style={styles.form}>
      <NameField label="Folder name" value={name} onChangeText={setName} onSubmit={save} />
      <View style={styles.colors} accessibilityRole="radiogroup">
        {folderColorNames.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{ checked: option === color }}
            onPress={() => {
              if (option !== color) haptics.tick();
              setColor(option);
            }}
            style={[styles.color, { backgroundColor: folderColors[option].front }]}>
            {option === color && <Icon name="check" color={folderInk} size={20} />}
          </Pressable>
        ))}
      </View>
      <Button title={folder ? 'Save' : 'Create folder'} disabled={!trimmed} onPress={save} />
      {folder && (
        <Pressable
          accessibilityRole="button"
          onPress={() => confirmDelete(folder)}
          style={styles.delete}>
          <AppText variant="button" tone="danger">
            Delete folder
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  color: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
