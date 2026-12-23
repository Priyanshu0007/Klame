import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NameField } from '@/components/name-field';
import { Sheet } from '@/components/sheet';
import { space } from '@/theme';

type FormProps = {
  /** What is being named, such as "File name". */
  label: string;
  name: string;
  onSave: (name: string) => void;
  onClose: () => void;
};

export function NameSheet({ open, title, ...form }: FormProps & { open: boolean; title: string }) {
  return (
    <Sheet open={open} onClose={form.onClose} title={title}>
      <NameForm {...form} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so it always starts from the current name. */
function NameForm({ label, name: current, onSave, onClose }: FormProps) {
  const [name, setName] = useState(current);
  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    onSave(trimmed);
    onClose();
  };

  return (
    <View style={styles.form}>
      <NameField label={label} value={name} onChangeText={setName} onSubmit={save} />
      <Button title="Save" disabled={!trimmed} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: space.lg } });
