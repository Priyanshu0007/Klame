import { getDocumentAsync } from 'expo-document-picker';

import type { PickedFile } from './import-documents';

/** Opens the system file picker. Returns an empty list when nothing was chosen. */
export async function openPicker(): Promise<PickedFile[]> {
  const result = await getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  return result.assets ?? [];
}
