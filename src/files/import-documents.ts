import type { VaultDocument } from '@/store/types';

export type PickedFile = { uri: string; name: string; size?: number; mimeType?: string };

type FirstPage = Pick<VaultDocument, 'page' | 'pageCount' | 'pageRatio'>;

export type ImportDeps = {
  createId(): string;
  now(): number;
  /** Moves the picked file into the vault and returns its size in bytes. */
  store(uri: string, file: string): Promise<number>;
  /** Removes whatever a failed `store` left behind. */
  discard(file: string): void;
  readFirstPage(file: string, id: string, mimeType: string): Promise<FirstPage>;
};

/** Shape of an A4 page, for files whose first page cannot be drawn. */
const plainPage: FirstPage = { page: null, pageCount: 0, pageRatio: 1 / Math.SQRT2 };

const typesByExtension: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  gif: 'image/gif',
};
const extensionsByType: Record<string, string> = { 'image/jpeg': 'jpg' };

/** A document exists only once its file is stored, so no record can point at nothing. */
export async function importDocuments(
  picked: PickedFile[],
  folderId: string,
  existingNames: string[],
  deps: ImportDeps
): Promise<{ added: VaultDocument[]; failed: string[] }> {
  const added: VaultDocument[] = [];
  const failed: string[] = [];
  const taken = new Set(existingNames.map((name) => name.toLowerCase()));

  for (const source of picked) {
    const { title, extension } = splitName(source.name);
    const mimeType = source.mimeType ?? typesByExtension[extension] ?? 'application/octet-stream';
    const id = deps.createId();
    const file = `files/${id}.${storedExtension(extension, mimeType)}`;

    let size: number;
    try {
      size = await deps.store(source.uri, file);
    } catch {
      deps.discard(file);
      failed.push(source.name);
      continue;
    }

    const firstPage = await deps.readFirstPage(file, id, mimeType).catch(() => plainPage);
    const name = uniqueName(title, taken);
    taken.add(name.toLowerCase());
    added.push({
      id,
      folderId,
      name,
      file,
      ...firstPage,
      mimeType,
      size,
      addedAt: deps.now(),
      openedAt: null,
    });
  }

  return { added, failed };
}

function splitName(name: string) {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return { title: name || 'Untitled', extension: '' };
  return { title: name.slice(0, dot), extension: name.slice(dot + 1).toLowerCase() };
}

function storedExtension(extension: string, mimeType: string) {
  if (extension in typesByExtension) return extension;
  const subtype = mimeType.split('/')[1] ?? '';
  return extensionsByType[mimeType] ?? (subtype in typesByExtension ? subtype : 'bin');
}

function uniqueName(name: string, taken: Set<string>) {
  if (!taken.has(name.toLowerCase())) return name;
  let number = 2;
  while (taken.has(`${name} ${number}`.toLowerCase())) number += 1;
  return `${name} ${number}`;
}
