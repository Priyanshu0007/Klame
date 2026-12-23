import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import type { VaultDocument } from '@/store/types';

import { shareName } from './share-name';
import { fileUri } from './vault-files';

/** Opens the system share sheet with a copy that carries the document's own name. */
export async function shareDocument({ name, file, mimeType }: VaultDocument) {
  const folder = new Directory(Paths.cache, 'share');
  // Only the latest shared copy is kept.
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const copy = new File(folder, shareName(name, file));
  await new File(fileUri(file)).copy(copy);
  await shareAsync(copy.uri, { mimeType, dialogTitle: name });
}
