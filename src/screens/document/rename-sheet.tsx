import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NameField } from '@/components/name-field';
import { Sheet } from '@/components/sheet';
import { useAppDispatch } from '@/store';
import type { VaultDocument } from '@/store/types';
import { documentRenamed } from '@/store/vault-slice';
import { space } from '@/theme';

type Props = { document: VaultDocument; open: boolean; onClose: () => void };

export function RenameSheet({ document, open, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Rename file">
      <RenameForm document={document} onClose={onClose} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so it always starts from the current name. */
function RenameForm({ document, onClose }: Omit<Props, 'open'>) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(document.name);
  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    dispatch(documentRenamed({ id: document.id, name: trimmed }));
    onClose();
  };

  return (
    <View style={styles.form}>
      <NameField label="File name" value={name} onChangeText={setName} onSubmit={save} />
      <Button title="Save" disabled={!trimmed} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space.lg } });
